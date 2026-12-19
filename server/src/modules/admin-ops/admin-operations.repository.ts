import type { QueryFilter, Types } from "mongoose";

import Order from "@/modules/order/order.model";
import type { IOrder } from "@/modules/order/order.model";
import ReturnRequest from "@/modules/return/return.model";
import {
  ACTIVE_RETURN_STATUSES,
  ORDER_STATUSES,
  buildAttentionOrderFilter,
  buildStaleCardFilter,
  type OrderStatus,
} from "@/modules/admin-ops/admin-operations.rules";

const PAYMENT_STATUSES = ["pending", "paid", "failed"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

interface GroupRow {
  _id: string | null;
  count: number;
}

export interface OrderOperationalCounts {
  total: number;
  byOrderStatus: Record<OrderStatus, number>;
  byPaymentStatus: Record<PaymentStatus, number>;
  stalePendingCard: number;
  stockConflict: number;
  attention: number;
}

export interface ReturnOperationalCounts {
  active: number;
  failed: number;
}

export interface AttentionOrderRecord {
  _id: Types.ObjectId;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  totalAmount?: number | null;
  paymentStatus?: string | null;
  paymentType?: string | null;
  orderStatus?: string | null;
  createdAt?: Date;
  deliveredAt?: Date | null;
  stockConflict?: boolean | null;
  user?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
}

export interface OrderStatusSnapshot {
  _id: Types.ObjectId;
  orderStatus?: string | null;
  deliveredAt?: Date | null;
}

export interface TransitionedOrder {
  _id: Types.ObjectId;
  orderStatus?: string | null;
  deliveredAt?: Date | null;
}

function toCountRecord<K extends string>(
  keys: readonly K[],
  rows: GroupRow[],
): Record<K, number> {
  const record = Object.fromEntries(keys.map((key) => [key, 0])) as Record<
    K,
    number
  >;

  for (const row of rows) {
    if (row._id && (keys as readonly string[]).includes(row._id)) {
      record[row._id as K] = row.count;
    }
  }

  return record;
}

/** One order scan for status counts plus indexed/workable count queries. */
export async function getOrderOperationalCounts(
  now = new Date(),
): Promise<OrderOperationalCounts> {
  const staleFilter = buildStaleCardFilter(now);
  const attentionFilter = buildAttentionOrderFilter(now);

  const [facets, stalePendingCard, stockConflict, attention] =
    await Promise.all([
      Order.aggregate<{
        byOrderStatus: GroupRow[];
        byPaymentStatus: GroupRow[];
        total: { count: number }[];
      }>([
        {
          $facet: {
            byOrderStatus: [
              { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
            ],
            byPaymentStatus: [
              { $group: { _id: "$paymentStatus", count: { $sum: 1 } } },
            ],
            total: [{ $count: "count" }],
          },
        },
      ]),
      Order.countDocuments(staleFilter),
      Order.countDocuments({ stockConflict: true }),
      Order.countDocuments(attentionFilter),
    ]);

  const facet = facets[0] ?? {
    byOrderStatus: [],
    byPaymentStatus: [],
    total: [],
  };

  return {
    total: facet.total[0]?.count ?? 0,
    byOrderStatus: toCountRecord(ORDER_STATUSES, facet.byOrderStatus),
    byPaymentStatus: toCountRecord(PAYMENT_STATUSES, facet.byPaymentStatus),
    stalePendingCard,
    stockConflict,
    attention,
  };
}

const ATTENTION_ORDER_FIELDS =
  "_id name email phone totalAmount paymentStatus paymentType " +
  "orderStatus createdAt deliveredAt stockConflict user";

export async function findAttentionOrders(
  filter: QueryFilter<IOrder>,
  skip: number,
  limit: number,
): Promise<AttentionOrderRecord[]> {
  const orders = await Order.find(filter)
    .select(ATTENTION_ORDER_FIELDS)
    .populate("user", "name email phone")
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  return orders as unknown as AttentionOrderRecord[];
}

export async function countOrders(filter: QueryFilter<IOrder>) {
  return await Order.countDocuments(filter);
}

export async function findOrderStatusSnapshots(
  ids: string[],
): Promise<OrderStatusSnapshot[]> {
  const orders = await Order.find({ _id: { $in: ids } })
    .select("_id orderStatus deliveredAt")
    .lean();

  return orders as unknown as OrderStatusSnapshot[];
}

/**
 * Guarded atomic transition: the stored status must still match what the
 * decision was based on. `$ifNull` preserves the first deliveredAt forever.
 */
export async function transitionOrderStatus(
  id: string,
  expectedStatus: OrderStatus,
  nextStatus: OrderStatus,
  now: Date,
): Promise<TransitionedOrder | null> {
  if (nextStatus === "delivered") {
    const order = await Order.findOneAndUpdate(
      { _id: id, orderStatus: expectedStatus },
      [
        {
          $set: {
            orderStatus: nextStatus,
            deliveredAt: { $ifNull: ["$deliveredAt", now] },
            updatedAt: now,
          },
        },
      ],
      { new: true },
    )
      .select("_id orderStatus deliveredAt")
      .lean();

    return order as unknown as TransitionedOrder | null;
  }

  const order = await Order.findOneAndUpdate(
    { _id: id, orderStatus: expectedStatus },
    { $set: { orderStatus: nextStatus } },
    { new: true },
  )
    .select("_id orderStatus deliveredAt")
    .lean();

  return order as unknown as TransitionedOrder | null;
}

/**
 * Active = requested/approved/received. Failed = a refund or restock attempt
 * needs operator recovery on the return.
 */
export async function countReturns(): Promise<ReturnOperationalCounts> {
  const [active, failed] = await Promise.all([
    ReturnRequest.countDocuments({
      status: { $in: [...ACTIVE_RETURN_STATUSES] },
    }),
    ReturnRequest.countDocuments({
      $or: [
        { "refund.status": "failed" },
        { restockStatus: "failed" },
        { "items.restock": "failed" },
      ],
    }),
  ]);

  return { active, failed };
}

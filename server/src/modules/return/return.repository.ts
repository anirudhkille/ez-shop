import type { QueryFilter, Types, UpdateQuery } from "mongoose";

import ReturnRequest from "@/modules/return/return.model";
import type {
  IRefundEvent,
  IReturnRequest,
  RefundMethod,
  RefundProvider,
  RefundStatus,
  ReturnStatus,
  ReturnRestockStatus,
} from "@/modules/return/return.model";
import type { TransactionSession } from "@/utils/transaction";

export type ReturnRecord = IReturnRequest & { _id: Types.ObjectId };

export type ReturnWithRefs = ReturnRecord & {
  order?: Record<string, unknown> | null;
  user?: Record<string, unknown> | null;
};

const BUYER_FIELDS = "name email phone";

export const create = async (data: Partial<IReturnRequest>) =>
  await ReturnRequest.create(data);

export const findById = async (
  id: string,
  session: TransactionSession = null,
) => {
  const query = ReturnRequest.findById(id);
  if (session) query.session(session);
  return (await query.lean()) as ReturnRecord | null;
};

export const findByIdWithRefs = async (id: string) =>
  (await ReturnRequest.findById(id)
    .populate({
      path: "order",
      populate: { path: "products.product", select: "name image price slug" },
    })
    .populate("user", BUYER_FIELDS)
    .lean()) as ReturnWithRefs | null;

export const findByIdempotencyKey = async (key: string) =>
  (await ReturnRequest.findOne({
    idempotencyKey: key,
  }).lean()) as ReturnRecord | null;

export const findByRefundReference = async (reference: string) =>
  (await ReturnRequest.findOne({
    "refund.reference": reference,
  }).lean()) as ReturnRecord | null;

export const sumSucceededRefundAmount = async (
  orderId: string,
  session: TransactionSession = null,
) => {
  const query = ReturnRequest.find({
    order: orderId,
    "refund.status": "succeeded",
  }).select("refund.amount");
  if (session) query.session(session);
  const records = await query.lean();

  return records.reduce((sum, record) => sum + (record.refund?.amount ?? 0), 0);
};

export const findByUser = async (
  userId: string,
  skip: number,
  limit: number,
  filter: QueryFilter<IReturnRequest> = {},
) =>
  (await ReturnRequest.find({ ...filter, user: userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean()) as ReturnRecord[];

export const countByUser = async (
  userId: string,
  filter: QueryFilter<IReturnRequest> = {},
) => await ReturnRequest.countDocuments({ ...filter, user: userId });

export const find = async (
  skip: number,
  limit: number,
  filter: QueryFilter<IReturnRequest> = {},
) =>
  (await ReturnRequest.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate("order")
    .populate("user", BUYER_FIELDS)
    .lean()) as unknown as ReturnWithRefs[];

export const countDocuments = async (
  filter: QueryFilter<IReturnRequest> = {},
) => await ReturnRequest.countDocuments(filter);

export const findByOrderForAccounting = async (orderId: string) =>
  (await ReturnRequest.find({
    order: orderId,
    status: { $nin: ["rejected", "cancelled"] },
  })
    .select("status items.orderLineId items.quantity items.allocatedDiscount")
    .lean()) as ReturnRecord[];

export const getReturnedQuantityByLine = async (orderId: string) => {
  const records = await findByOrderForAccounting(orderId);
  const quantities: Record<string, number> = {};

  for (const record of records) {
    for (const item of record.items) {
      quantities[item.orderLineId] =
        (quantities[item.orderLineId] ?? 0) + item.quantity;
    }
  }

  return quantities;
};

export const countActiveByOrder = async (orderId: string) =>
  await ReturnRequest.countDocuments({
    order: orderId,
    status: { $in: ["requested", "approved", "received"] },
  });

export const updateById = async (
  id: string,
  update: UpdateQuery<IReturnRequest>,
  session: TransactionSession = null,
) =>
  (await ReturnRequest.findByIdAndUpdate(id, update, {
    new: true,
    ...(session ? { session } : {}),
  }).lean()) as ReturnRecord | null;

export const claimStatus = async (
  id: string,
  from: ReturnStatus[],
  update: UpdateQuery<IReturnRequest>,
) =>
  (await ReturnRequest.findOneAndUpdate(
    { _id: id, status: { $in: from } },
    update,
    { new: true },
  ).lean()) as ReturnRecord | null;

export const claimReceive = async (
  id: string,
  adminId: string,
  now: Date,
  adminNotes?: string,
) =>
  (await ReturnRequest.findOneAndUpdate(
    { _id: id, status: "approved" },
    {
      $set: {
        status: "received",
        receivedAt: now,
        receivedBy: adminId,
        restockStatus: "processing",
        ...(adminNotes ? { adminNotes } : {}),
      },
    },
    { new: true },
  ).lean()) as ReturnRecord | null;

export const claimRestockRetry = async (id: string, adminNotes?: string) =>
  (await ReturnRequest.findOneAndUpdate(
    {
      _id: id,
      status: "received",
      restockStatus: {
        $in: ["pending", "failed", "partial", "processing"],
      },
    },
    {
      $set: {
        restockStatus: "processing",
        ...(adminNotes ? { adminNotes } : {}),
      },
    },
    { new: true },
  ).lean()) as ReturnRecord | null;

export const claimItemRestock = async (
  id: string,
  orderLineId: string,
  now: Date,
) => {
  const result = await ReturnRequest.updateOne(
    {
      _id: id,
      items: {
        $elemMatch: {
          orderLineId,
          restock: { $in: ["pending", "failed"] },
        },
      },
    },
    {
      $set: {
        "items.$[item].restock": "done",
        "items.$[item].restockedAt": now,
      },
      $unset: { "items.$[item].restockNote": 1 },
    },
    { arrayFilters: [{ "item.orderLineId": orderLineId }] },
  );

  return result.matchedCount > 0;
};

export const markItemRestock = async (
  id: string,
  orderLineId: string,
  status: "skipped" | "failed",
  note: string,
  now: Date,
) => {
  const result = await ReturnRequest.updateOne(
    {
      _id: id,
      items: {
        $elemMatch: {
          orderLineId,
          restock: { $in: ["pending", "failed", "done"] },
        },
      },
    },
    {
      $set: {
        "items.$[item].restock": status,
        "items.$[item].restockedAt": now,
        "items.$[item].restockNote": note,
      },
    },
    { arrayFilters: [{ "item.orderLineId": orderLineId }] },
  );

  return result.matchedCount > 0;
};

export const setRestockStatus = async (
  id: string,
  status: ReturnRestockStatus,
  now = new Date(),
) =>
  await ReturnRequest.updateOne(
    { _id: id },
    {
      $set: {
        restockStatus: status,
        ...(status === "done" || status === "skipped"
          ? { restockedAt: now }
          : {}),
      },
    },
  );

export interface RefundClaim {
  provider: RefundProvider;
  method: RefundMethod;
  amount: number;
  status: RefundStatus;
  attempt: number;
  shippingReimbursement: number;
  refundTotal: number;
  processedBy?: string;
  notes?: string;
}

export const claimRefund = async (
  id: string,
  claim: RefundClaim,
  session: TransactionSession = null,
) =>
  (await ReturnRequest.findOneAndUpdate(
    {
      _id: id,
      status: "received",
      $or: [
        { "refund.status": { $exists: false } },
        { "refund.status": { $in: ["pending", "failed"] } },
      ],
    },
    {
      $set: {
        shippingReimbursement: claim.shippingReimbursement,
        refundTotal: claim.refundTotal,
        "refund.provider": claim.provider,
        "refund.method": claim.method,
        "refund.amount": claim.amount,
        "refund.status": claim.status,
        "refund.attempt": claim.attempt,
        ...(claim.processedBy
          ? { "refund.processedBy": claim.processedBy }
          : {}),
        ...(claim.notes ? { "refund.notes": claim.notes } : {}),
      },
    },
    { new: true, ...(session ? { session } : {}) },
  ).lean()) as ReturnRecord | null;

export interface RefundResultUpdate {
  provider: RefundProvider;
  method: RefundMethod;
  amount: number;
  attempt: number;
  reference?: string;
  processedBy?: string;
  processedAt: Date;
  note?: string;
  shippingReimbursement?: number;
  refundTotal?: number;
}

export const markRefundSucceeded = async (
  id: string,
  result: RefundResultUpdate,
  session: TransactionSession = null,
) =>
  (await ReturnRequest.findOneAndUpdate(
    {
      _id: id,
      status: "received",
      "refund.status": { $ne: "succeeded" },
    },
    {
      $set: {
        status: "refunded",
        refundedAt: result.processedAt,
        "refund.provider": result.provider,
        "refund.method": result.method,
        "refund.amount": result.amount,
        "refund.status": "succeeded",
        "refund.attempt": result.attempt,
        "refund.processedAt": result.processedAt,
        ...(result.reference ? { "refund.reference": result.reference } : {}),
        ...(result.processedBy
          ? { "refund.processedBy": result.processedBy }
          : {}),
        ...(result.note ? { "refund.notes": result.note } : {}),
        ...(result.shippingReimbursement !== undefined
          ? { shippingReimbursement: result.shippingReimbursement }
          : {}),
        ...(result.refundTotal !== undefined
          ? { refundTotal: result.refundTotal }
          : {}),
      },
    },
    { new: true, ...(session ? { session } : {}) },
  ).lean()) as ReturnRecord | null;

export const markRefundProcessing = async (
  id: string,
  result: RefundResultUpdate,
  session: TransactionSession = null,
) =>
  (await ReturnRequest.findOneAndUpdate(
    {
      _id: id,
      status: "received",
      "refund.status": { $ne: "succeeded" },
    },
    {
      $set: {
        "refund.provider": result.provider,
        "refund.method": result.method,
        "refund.amount": result.amount,
        "refund.status": "processing",
        "refund.attempt": result.attempt,
        ...(result.reference ? { "refund.reference": result.reference } : {}),
      },
    },
    { new: true, ...(session ? { session } : {}) },
  ).lean()) as ReturnRecord | null;

export const markRefundFailed = async (
  id: string,
  result: RefundResultUpdate,
  session: TransactionSession = null,
) =>
  (await ReturnRequest.findOneAndUpdate(
    {
      _id: id,
      status: "received",
      "refund.status": { $ne: "succeeded" },
    },
    {
      $set: {
        "refund.provider": result.provider,
        "refund.method": result.method,
        "refund.amount": result.amount,
        "refund.status": "failed",
        "refund.attempt": result.attempt,
        ...(result.reference ? { "refund.reference": result.reference } : {}),
        ...(result.note ? { "refund.notes": result.note } : {}),
      },
    },
    { new: true, ...(session ? { session } : {}) },
  ).lean()) as ReturnRecord | null;

export const appendRefundEvent = async (
  id: string,
  event: IRefundEvent,
  session: TransactionSession = null,
) =>
  await ReturnRequest.updateOne(
    { _id: id },
    { $push: { refundEvents: event } },
    session ? { session } : {},
  );

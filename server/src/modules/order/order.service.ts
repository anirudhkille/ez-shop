import type mongoose from "mongoose";
import { env } from "@/config/env.config";
import { logger } from "@/config/logger";
import * as orderRepository from "@/modules/order/order.repository";
import * as returnRepository from "@/modules/return/return.repository";
import { blocksOrderDeletion } from "@/modules/return/return.eligibility";
import {
  priceCart,
  priceGuestLines,
  requireGuestAddress,
  resolveSavedAddress,
  type GuestCheckoutBody,
} from "@/modules/order/order.intent";
import { placeCODOrderFlow } from "@/modules/order/order.cod";
import type { DeliveryMethod, IOrder } from "@/modules/order/order.model";
import { AppError } from "@/utils/app-error";
import * as invoiceRepository from "@/modules/invoice/invoice.repository";
import { escapeRegex } from "@/validation/common.schema";
import type { QueryFilter } from "mongoose";

interface CODRequestBody {
  addressId: string;
  deliveryMethod: DeliveryMethod;
  couponCode?: string;
}

export const placeCODOrder = async (userId: string, body: CODRequestBody) => {
  const { addressId, deliveryMethod, couponCode } = body;

  const lines = await priceCart(userId);
  const address = await resolveSavedAddress(addressId);

  const order = await placeCODOrderFlow({
    lines,
    buyer: { kind: "user", userId },
    address,
    deliveryMethod,
    couponCode,
    paymentType: "cod",
    cartUserId: userId,
  });

  return {
    orderId: order._id,
    redirectUrl: `${env.CLIENT_URL}/success?orderId=${order._id}`,
  };
};

export const getOrders = async (
  limit: number,
  page: number,
  query: { search?: string; orderStatus?: string; paymentStatus?: string } = {},
) => {
  const skip = (page - 1) * limit;

  const filter: QueryFilter<IOrder> = {};

  if (query.orderStatus) {
    filter.orderStatus = query.orderStatus as IOrder["orderStatus"];
  }

  if (query.paymentStatus) {
    filter.paymentStatus = query.paymentStatus as IOrder["paymentStatus"];
  }

  const search = query.search?.trim();
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: pattern },
      { email: pattern },
      { "address.city": pattern },
      { "address.zipCode": pattern },
    ];
  }

  const [orders, total] = await Promise.all([
    orderRepository.find(skip, limit, filter),
    orderRepository.countDocuments(filter),
  ]);

  return {
    items: orders,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getOrderStats = async () => {
  const [byStatus, totalOrders] = await Promise.all([
    orderRepository.revenueByStatus(),
    orderRepository.countDocuments(),
  ]);

  return computeOrderStats(byStatus, totalOrders);
};

export const computeOrderStats = (
  byStatus: Record<
    string,
    { revenue: number; refunded?: number; count: number }
  >,
  totalOrders: number,
) => {
  const paid = byStatus.paid ?? { revenue: 0, refunded: 0, count: 0 };
  const grossRevenue = paid.revenue;
  const refundedRevenue = paid.refunded ?? 0;
  const netRevenue = Math.round((grossRevenue - refundedRevenue) * 100) / 100;

  return {
    totalOrders,
    // Kept for existing admin consumers; it now reports net revenue.
    totalRevenue: netRevenue,
    grossRevenue,
    refundedRevenue,
    netRevenue,
    paidOrders: paid.count,
    pendingOrders: byStatus.pending?.count ?? 0,
    failedOrders: byStatus.failed?.count ?? 0,
  };
};

export const getMyOrder = async (
  userId: string,
  limit: number,
  page: number,
) => {
  const skip = (page - 1) * limit;

  const [orders, total] = await Promise.all([
    orderRepository.findByUser(userId, skip, limit),
    orderRepository.countByUser(userId),
  ]);

  return {
    items: orders,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const isOrderAccessible = (
  order: { user?: mongoose.Types.ObjectId | string | null },
  user?: Express.User,
): boolean => {
  if (!user) return true;
  if (user.role === "Admin") return true;
  if (!order.user) return false;
  return (
    String((order.user as unknown as { _id?: unknown })._id ?? order.user) ===
    String(user._id)
  );
};

export const getOrderById = async (id: string, user?: Express.User) => {
  const order = await orderRepository.findByIdPopulated(id, {
    includeBuyer: user?.role === "Admin",
  });

  if (!order) throw new AppError("Orders not found", 404);

  if (!isOrderAccessible(order, user)) throw new AppError("Access denied", 403);

  const returnedByLine = await returnRepository.getReturnedQuantityByLine(id);
  const plainOrder =
    typeof (order as { toObject?: unknown }).toObject === "function"
      ? (order as { toObject: () => Record<string, unknown> }).toObject()
      : (order as unknown as Record<string, unknown>);

  return { ...plainOrder, returnedByLine };
};

export const placeGuestCODOrder = async (body: GuestCheckoutBody) => {
  const { products, address, deliveryMethod, name, email, phone, couponCode } =
    body;

  const shippingAddress = requireGuestAddress(address);
  const lines = await priceGuestLines(products);

  const order = await placeCODOrderFlow({
    lines,
    buyer: { kind: "guest", name, email, phone },
    address: shippingAddress,
    deliveryMethod,
    couponCode,
    paymentType: "cod",
  });

  return {
    orderId: order._id,
    redirectUrl: `${env.CLIENT_URL}/success?orderId=${order._id}`,
  };
};

export const updateOrder = async (
  id: string,
  body: Partial<Pick<IOrder, "orderStatus" | "paymentStatus">>,
) => {
  const existing = await orderRepository.findById(id);

  if (!existing) {
    throw new AppError("Order not found", 404);
  }

  const updates: Partial<IOrder> = { ...body };

  // The first delivery time is an immutable fact; moving the status back to
  // shipped must not clear it. The client cannot set it.
  if (body.orderStatus === "delivered" && !existing.deliveredAt) {
    updates.deliveredAt = new Date();
  }

  const order = await orderRepository.findByIdAndUpdate(id, updates);

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  return order;
};

export const deleteOrder = async (id: string) => {
  const now = new Date();
  const lease = new Date(now.getTime() + 60_000);
  const locked = await orderRepository.acquireReturnLock(id, lease, now);

  if (!locked) {
    const exists = await orderRepository.findById(id);

    if (!exists) {
      throw new AppError("Order not found", 404);
    }

    throw new AppError(
      "A return request is being processed for this order",
      409,
      "ORDER_BUSY",
    );
  }

  try {
    const activeReturns = await returnRepository.countActiveByOrder(id);

    if (blocksOrderDeletion(activeReturns)) {
      throw new AppError(
        "Order has active returns and cannot be deleted",
        409,
        "ORDER_HAS_RETURNS",
      );
    }

    const order = await orderRepository.deleteById(id);

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    // Invoices are derived from the order and have no standalone meaning. The
    // order is already gone, so a failure here must not report the delete as
    // failed; the orphaned invoice is logged for reconciliation.
    try {
      await invoiceRepository.deleteByOrder(id);
    } catch (error) {
      logger.error(
        { error, orderId: id },
        "Failed to delete the invoice for a deleted order",
      );
    }

    return { deleted: true };
  } finally {
    await orderRepository.releaseReturnLock(id, lease);
  }
};

export const getOrderBySessionId = async (
  sessionId: string,
  user?: Express.User,
) => {
  const order = await orderRepository.findOnePopulated({ sessionId });

  if (!order) throw new AppError("Order doesn't exists", 404);

  if (!isOrderAccessible(order, user)) throw new AppError("Access denied", 403);

  return order;
};

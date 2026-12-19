import type { QueryFilter } from "mongoose";

import type { IOrder } from "@/modules/order/order.model";
import type { ReturnStatus } from "@/modules/return/return.model";

export const ORDER_STATUSES = ["processing", "shipped", "delivered"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STALE_CARD_CUTOFF_MINUTES = 30;
export const ACTIVE_RETURN_STATUSES: readonly ReturnStatus[] = [
  "requested",
  "approved",
  "received",
];

/**
 * Conservative fulfillment flow. Delivered is terminal; backward moves and
 * same-state writes are rejected. Direct processing -> delivered is allowed
 * for orders fulfilled without a separate shipped scan.
 */
export const ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  processing: ["shipped", "delivered"],
  shipped: ["delivered"],
  delivered: [],
};

export type OrderTransitionDenialReason = "same_status" | "invalid_transition";

export type OrderTransitionCheck =
  | { allowed: true }
  | {
      allowed: false;
      reason: OrderTransitionDenialReason;
      code: "SAME_STATUS" | "INVALID_TRANSITION";
      message: string;
    };

export function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === "string" &&
    (ORDER_STATUSES as readonly string[]).includes(value)
  );
}

export function evaluateOrderStatusTransition(
  current: string,
  next: OrderStatus,
): OrderTransitionCheck {
  if (current === next) {
    return {
      allowed: false,
      reason: "same_status",
      code: "SAME_STATUS",
      message: `Order is already ${next}`,
    };
  }

  if (!isOrderStatus(current)) {
    return {
      allowed: false,
      reason: "invalid_transition",
      code: "INVALID_TRANSITION",
      message: `Unknown current order status "${current}"`,
    };
  }

  if (!ORDER_STATUS_TRANSITIONS[current].includes(next)) {
    return {
      allowed: false,
      reason: "invalid_transition",
      code: "INVALID_TRANSITION",
      message: `Cannot change order status from ${current} to ${next}`,
    };
  }

  return { allowed: true };
}

export function getStaleCardCutoff(now = new Date()): Date {
  return new Date(now.getTime() - STALE_CARD_CUTOFF_MINUTES * 60 * 1000);
}

export function buildStaleCardFilter(now = new Date()): QueryFilter<IOrder> {
  return {
    paymentType: "card",
    paymentStatus: "pending",
    createdAt: { $lt: getStaleCardCutoff(now) },
  };
}

export function buildAttentionOrderFilter(
  now = new Date(),
): QueryFilter<IOrder> {
  return {
    $or: [
      { stockConflict: true },
      { paymentStatus: "failed" },
      buildStaleCardFilter(now),
    ],
  };
}

export type AttentionReason =
  "stock_conflict" | "failed_payment" | "stale_pending_card";

export interface AttentionOrderFacts {
  stockConflict?: boolean | null;
  paymentStatus?: string | null;
  paymentType?: string | null;
  createdAt?: Date | string | null;
}

export function isStalePendingCardOrder(
  order: AttentionOrderFacts,
  now = new Date(),
): boolean {
  if (order.paymentType !== "card" || order.paymentStatus !== "pending") {
    return false;
  }
  if (!order.createdAt) return false;

  const createdAt =
    order.createdAt instanceof Date
      ? order.createdAt
      : new Date(order.createdAt);
  if (Number.isNaN(createdAt.getTime())) return false;

  return createdAt.getTime() < getStaleCardCutoff(now).getTime();
}

export function getAttentionReasons(
  order: AttentionOrderFacts,
  now = new Date(),
): AttentionReason[] {
  const reasons: AttentionReason[] = [];

  if (order.stockConflict === true) reasons.push("stock_conflict");
  if (order.paymentStatus === "failed") reasons.push("failed_payment");
  if (isStalePendingCardOrder(order, now)) reasons.push("stale_pending_card");

  return reasons;
}

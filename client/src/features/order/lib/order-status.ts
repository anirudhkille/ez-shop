import type { TOrderProduct, TOrderSummary } from "../types";

/**
 * `orderStatus` is constrained by the server enum to
 * processing | shipped | delivered (server/src/modules/order/order.model.ts),
 * so the filter row only offers statuses an order can actually hold.
 */
export const ORDER_STATUS_FILTERS = [
  "all",
  "processing",
  "shipped",
  "delivered",
] as const;

export type TOrderStatusFilter = (typeof ORDER_STATUS_FILTERS)[number];

const STATUS_META: Record<string, { label: string; className: string }> = {
  processing: {
    label: "Processing",
    className: "border-warning/20 bg-warning/10 text-warning",
  },
  shipped: {
    label: "Shipped",
    className: "border-info/20 bg-info/10 text-info",
  },
  delivered: {
    label: "Delivered",
    className: "border-success/20 bg-success/10 text-success",
  },
};

export const getOrderStatusMeta = (status?: string) =>
  STATUS_META[status ?? ""] ?? {
    label: status || "Unknown",
    className: "border-brand-border bg-muted/40 text-muted-foreground",
  };

/** A card order the Stripe webhook has not settled yet. */
export const isAwaitingPayment = (order?: {
  paymentType?: string;
  paymentStatus?: string;
}) => order?.paymentType === "card" && order?.paymentStatus === "pending";

export const AWAITING_PAYMENT_META = {
  label: "Awaiting payment",
  className: "border-warning/20 bg-warning/10 text-warning",
};

export const matchesStatusFilter = (
  order: TOrderSummary,
  filter: TOrderStatusFilter
): boolean => filter === "all" || order.orderStatus === filter;

/**
 * `products[].product` is populated by the server
 * (order.repository.ts -> findByUser), but a populate can still fail per
 * document, so callers narrow it instead of assuming an object.
 */
export const getLineItemProduct = (product: TOrderProduct["product"]) =>
  typeof product === "string" ? null : product;

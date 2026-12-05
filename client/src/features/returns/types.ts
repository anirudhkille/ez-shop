export const RETURN_STATUSES = [
  "requested",
  "approved",
  "rejected",
  "received",
  "refunded",
  "cancelled",
] as const;

export type TReturnStatus = (typeof RETURN_STATUSES)[number];

export const RETURN_CONDITIONS = [
  "unopened",
  "opened_unused",
  "used",
  "damaged",
  "defective",
] as const;

export type TReturnCondition = (typeof RETURN_CONDITIONS)[number];

export const RETURN_REASONS = [
  "size_fit",
  "changed_mind",
  "damaged",
  "defective",
  "wrong_item",
  "not_as_described",
  "other",
] as const;

export type TReturnReason = (typeof RETURN_REASONS)[number];

export type TReturnRefundProvider = "stripe" | "manual";

export type TReturnRefundMethod =
  "card" | "cash" | "bank_transfer" | "upi" | "store_credit" | "manual";

export type TReturnRefundStatus =
  "pending" | "processing" | "succeeded" | "failed";

export const RETURN_CONDITION_LABELS: Record<TReturnCondition, string> = {
  unopened: "Unopened",
  opened_unused: "Opened, unused",
  used: "Used",
  damaged: "Damaged",
  defective: "Defective",
};

export const RETURN_REASON_LABELS: Record<TReturnReason, string> = {
  size_fit: "Size or fit",
  changed_mind: "Changed mind",
  damaged: "Damaged on arrival",
  defective: "Defective",
  wrong_item: "Wrong item",
  not_as_described: "Not as described",
  other: "Other",
};

export const RETURN_CONDITION_OPTIONS = RETURN_CONDITIONS.map((value) => ({
  label: RETURN_CONDITION_LABELS[value],
  value,
}));

export const RETURN_REASON_OPTIONS = RETURN_REASONS.map((value) => ({
  label: RETURN_REASON_LABELS[value],
  value,
}));

export const REFUND_METHOD_LABELS: Record<TReturnRefundMethod, string> = {
  card: "Card",
  cash: "Cash",
  bank_transfer: "Bank transfer",
  upi: "UPI",
  store_credit: "Store credit",
  manual: "Manual",
};

/** Fields shared by the create response and the customer detail response. */
export type TReturnItem = {
  orderLineId: string;
  product?: string | { _id?: string; name?: string; image?: string };
  productName: string;
  productImage?: string;
  variantId?: string;
  size?: string;
  color?: string;
  sku?: string;
  quantity: number;
  orderedQuantity: number;
  unitPrice: number;
  grossAmount: number;
  allocatedDiscount: number;
  refundAmount: number;
  condition: TReturnCondition;
  reason: TReturnReason;
  photos: string[];
  restock?: "pending" | "done" | "skipped" | "failed";
};

/**
 * The customer list response sends a compact summary. The spec names the
 * item-count and first-item fields but not their wire names, so both the
 * documented summary shape and a nested `firstItem` are accepted.
 */
export type TReturnSummary = {
  _id: string;
  order: string | { _id: string };
  status: TReturnStatus;
  refundTotal: number;
  itemCount?: number;
  requestedAt: string;
  refundedAt?: string;
  updatedAt?: string;
  firstItem?: { productName?: string; productImage?: string } | null;
};

/** The detail response may populate the order summary or send its id. */
export type TReturnOrderSummary = {
  _id: string;
  orderStatus?: string;
  paymentType?: string;
  paymentStatus?: string;
  subtotal?: number;
  discount?: number;
  deliveryCharge?: number;
  totalAmount?: number;
  refundedAmount?: number;
  deliveredAt?: string;
  createdAt?: string;
};

export type TReturnOrderRef = string | TReturnOrderSummary;

export type TReturnRefundSummary = {
  provider: TReturnRefundProvider;
  method: TReturnRefundMethod;
  amount: number;
  status: TReturnRefundStatus;
  reference?: string;
  processedAt?: string;
};

/** Customer-visible detail. Admin-only fields are absent by contract. */
export type TReturnDetail = {
  _id: string;
  order: TReturnOrderRef;
  orderSummary?: TReturnOrderSummary;
  status: TReturnStatus;
  items: TReturnItem[];
  shippingReimbursement: number;
  refundTotal: number;
  rejectionReason?: string;
  refund?: TReturnRefundSummary | null;
  requestedAt: string;
  approvedAt?: string;
  rejectedAt?: string;
  receivedAt?: string;
  refundedAt?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type TCreateReturnItem = {
  orderLineId: string;
  quantity: number;
  condition: TReturnCondition;
  reason: TReturnReason;
  photos: string[];
};

export type TCreateReturnPayload = {
  orderId: string;
  idempotencyKey?: string;
  items: TCreateReturnItem[];
};

export type TReturnPhotoUpload = {
  url: string;
  key: string;
};

export type TReturnListParams = {
  page?: number;
  limit?: number;
  status?: TReturnStatus;
  orderId?: string;
};

/** A line on the order detail response, narrowed to what the return UI needs. */
export type TReturnableOrderProduct = {
  _id?: string;
  name: string;
  image?: string;
  slug?: string;
};

export type TReturnableOrderLine = {
  _id?: string;
  product: string | TReturnableOrderProduct;
  quantity: number;
  price: number;
  size?: string;
  variantId?: string;
};

/**
 * Structural subset of the order detail payload. Keeping the type local avoids
 * a runtime import cycle between the order and returns features.
 */
export type TReturnableOrder = {
  _id: string;
  user?: string | null;
  orderStatus?: string;
  deliveredAt?: string;
  updatedAt?: string;
  subtotal?: number;
  discount?: number;
  products?: TReturnableOrderLine[];
  returnedByLine?: Record<string, number>;
};

export type TReturnableLine = {
  orderLineId: string;
  productName: string;
  productImage?: string;
  variantId?: string;
  size?: string;
  unitPrice: number;
  orderedQuantity: number;
  remainingQuantity: number;
};

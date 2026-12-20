import type {
  IReturnActorRef,
  IReturnCustomer,
  IReturnItem,
  IReturnListItem,
  IReturnOrder,
  IReturnOrderSummary,
  IReturnRequest,
  RefundMethod,
  RefundStatus,
  ReturnCondition,
  ReturnItemRestock,
  ReturnReason,
  ReturnRestockStatus,
  ReturnStatus,
} from "@/types";

export type ReturnStatusAction = "approve" | "reject" | "receive" | "cancel";

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  requested: "Requested",
  approved: "Approved",
  rejected: "Rejected",
  received: "Received",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

export const RETURN_CONDITION_LABELS: Record<ReturnCondition, string> = {
  unopened: "Unopened",
  opened_unused: "Opened, unused",
  used: "Used",
  damaged: "Damaged",
  defective: "Defective",
};

export const RETURN_REASON_LABELS: Record<ReturnReason, string> = {
  size_fit: "Size / fit",
  changed_mind: "Changed mind",
  damaged: "Damaged",
  defective: "Defective",
  wrong_item: "Wrong item",
  not_as_described: "Not as described",
  other: "Other",
};

export const REFUND_METHOD_LABELS: Record<RefundMethod, string> = {
  card: "Card",
  cash: "Cash",
  bank_transfer: "Bank transfer",
  upi: "UPI",
  store_credit: "Store credit",
  manual: "Manual",
};

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  succeeded: "Succeeded",
  failed: "Failed",
};

export const RESTOCK_STATUS_LABELS: Record<ReturnRestockStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  done: "Done",
  partial: "Partial",
  failed: "Failed",
  skipped: "Skipped",
};

export const RETURN_ITEM_RESTOCK_LABELS: Record<ReturnItemRestock, string> = {
  pending: "Pending",
  done: "Restocked",
  skipped: "Skipped",
  failed: "Failed",
};

export const CUSTOMER_REFUND_METHODS: RefundMethod[] = [
  "cash",
  "bank_transfer",
  "upi",
  "store_credit",
  "manual",
];

export function formatCurrency(value?: number | null) {
  const amount = Number.isFinite(value) ? Number(value) : 0;

  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function shortId(id?: string) {
  if (!id) return "—";
  return id.length > 8 ? id.slice(-8) : id;
}

export function returnStatusClass(status: ReturnStatus) {
  switch (status) {
    case "approved":
      return "border-transparent bg-secondary text-info";
    case "received":
      return "border-transparent bg-secondary text-primary";
    case "refunded":
      return "border-transparent bg-secondary text-success";
    case "rejected":
      return "border-transparent bg-secondary text-destructive";
    case "cancelled":
      return "border-transparent bg-muted text-muted-foreground";
    default:
      return "border-transparent bg-secondary text-foreground";
  }
}

export function refundStatusClass(status: RefundStatus) {
  switch (status) {
    case "succeeded":
      return "border-transparent bg-secondary text-success";
    case "failed":
      return "border-transparent bg-secondary text-destructive";
    case "processing":
      return "border-transparent bg-secondary text-info";
    default:
      return "border-transparent bg-muted text-muted-foreground";
  }
}

export function restockStatusClass(status: ReturnRestockStatus) {
  switch (status) {
    case "done":
      return "border-transparent bg-secondary text-success";
    case "failed":
      return "border-transparent bg-secondary text-destructive";
    case "processing":
      return "border-transparent bg-secondary text-info";
    default:
      return "border-transparent bg-muted text-muted-foreground";
  }
}

export function actorLabel(actor?: IReturnActorRef) {
  if (!actor) return "—";
  if (typeof actor === "string") return actor;

  return actor.name || actor.email || actor._id || "—";
}

export function getOrder(order?: IReturnOrder | string) {
  return order && typeof order !== "string" ? order : null;
}

export function getOrderId(order?: IReturnOrderSummary | string) {
  if (!order) return undefined;
  return typeof order === "string" ? order : order._id;
}

function asObject<T extends object>(value: T | string | undefined) {
  if (!value || typeof value === "string") return undefined;
  return value;
}

function firstDefined(...values: Array<string | undefined>) {
  return values.find((value) => value !== undefined);
}

export function getReturnCustomer(source: {
  order?: IReturnOrderSummary | IReturnOrder | string;
  user?: IReturnCustomer | string;
  customer?: IReturnCustomer;
}): IReturnCustomer {
  const order = asObject(source.order);
  const orderUser = asObject(order?.user);
  const requestUser = asObject(source.user);
  const user = source.customer ?? requestUser ?? orderUser;

  return {
    name: firstDefined(user?.name, order?.name),
    email: firstDefined(user?.email, order?.email),
    phone: firstDefined(user?.phone, order?.phone),
  };
}

export function getItemCount(item: IReturnListItem) {
  if (typeof item.itemCount === "number") return item.itemCount;
  if (!item.items) return 0;

  return item.items.reduce((total, line) => total + line.quantity, 0);
}

export function getReturnItemName(item: IReturnItem) {
  if (item.productName) return item.productName;
  if (item.product && typeof item.product === "object") {
    return item.product.name || "Product";
  }

  return "Product";
}

export function shippingReimbursementEligible(items: IReturnItem[]) {
  return items.some(
    (item) => item.reason === "defective" || item.reason === "wrong_item"
  );
}

export function hasPaymentIntent(order: IReturnOrder | null) {
  return Boolean(order?.paymentIntentId || order?.hasPaymentIntent);
}

export function getRefundDisabledReason(request: IReturnRequest) {
  if (request.status !== "received") {
    return "Only received returns can be refunded.";
  }

  if (request.refund?.status === "processing") {
    return "A refund is already processing for this return.";
  }

  const order = getOrder(request.order);

  if (!order) {
    return "The order could not be loaded.";
  }

  if (order.paymentStatus !== "paid") {
    return "Mark the order as paid before recording a refund.";
  }

  if (order.paymentType === "card") {
    if (request.refundTotal > 0 && !hasPaymentIntent(order)) {
      return "The order has no Stripe payment intent, so a card refund cannot be created.";
    }
  }

  return null;
}

const ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: "Some fields are invalid. Check the form and try again.",
  PAYMENT_NOT_PAID: "The order is not marked as paid yet.",
  PAYMENT_REFERENCE_MISSING:
    "The order has no Stripe payment intent. A card refund cannot be created.",
  REFUND_PROVIDER_MISMATCH:
    "The refund provider does not match the order payment type.",
  REFUND_AMOUNT_INVALID:
    "The refund amount is not valid. Check the shipping reimbursement and try again.",
  REFUND_IN_PROGRESS: "A refund is already processing for this return.",
  REFUND_ALREADY_PROCESSED: "This return has already been refunded.",
  RETURN_STATE_INVALID:
    "That action is not allowed from the return's current status.",
  RETURN_NOT_FOUND: "This return could not be found.",
  STRIPE_REFUND_FAILED:
    "Stripe rejected the refund. The return is still received; you can retry.",
};

export function describeReturnError(code?: string, fallback?: string) {
  if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  return fallback || "Something went wrong. Please try again.";
}

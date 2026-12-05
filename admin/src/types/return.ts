import type { IOrder } from "./order";

export type ReturnStatus =
  "requested" | "approved" | "rejected" | "received" | "refunded" | "cancelled";

export type ReturnCondition =
  "unopened" | "opened_unused" | "used" | "damaged" | "defective";

export type ReturnReason =
  | "size_fit"
  | "changed_mind"
  | "damaged"
  | "defective"
  | "wrong_item"
  | "not_as_described"
  | "other";

export type RefundProvider = "stripe" | "manual";

export type RefundMethod =
  "card" | "cash" | "bank_transfer" | "upi" | "store_credit" | "manual";

export type RefundStatus = "pending" | "processing" | "succeeded" | "failed";

export type ReturnRestockStatus =
  "pending" | "processing" | "done" | "partial" | "failed" | "skipped";

export type ReturnItemRestock = "pending" | "done" | "skipped" | "failed";

export interface IReturnActor {
  _id: string;
  name?: string;
  email?: string;
}

export type IReturnActorRef = string | IReturnActor;

export interface IReturnCustomer {
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
}

export interface IReturnItem {
  orderLineId: string;
  product: string | { _id: string; name?: string; image?: string };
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
  condition: ReturnCondition;
  reason: ReturnReason;
  photos?: string[];
  restock: ReturnItemRestock;
  restockedAt?: string;
  restockNote?: string;
}

export interface IReturnRefund {
  provider: RefundProvider;
  method: RefundMethod;
  amount: number;
  status: RefundStatus;
  reference?: string;
  processedBy?: IReturnActorRef;
  processedAt?: string;
  notes?: string;
  attempt: number;
}

export interface IReturnRefundEvent {
  _id?: string;
  at: string;
  source: "admin" | "stripe_webhook";
  eventId?: string;
  type: string;
  provider: RefundProvider;
  amount?: number;
  status?: RefundStatus;
  reference?: string;
  note?: string;
  actor?: IReturnActorRef;
}

export interface IReturnOrderSummary {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  user?: IReturnCustomer | string;
  totalAmount?: number;
  paymentType?: string;
  paymentStatus?: string;
  orderStatus?: string;
}

export interface IReturnOrderProduct {
  _id?: string;
  product: string | { _id: string; name?: string; image?: string };
  quantity: number;
  price: number;
  variant?: string;
  variantId?: string;
  size?: string;
  color?: string;
}

export interface IReturnOrder extends IReturnOrderSummary {
  products: IReturnOrderProduct[];
  address?: IOrder["address"];
  subtotal: number;
  deliveryCharge: number;
  discount?: number;
  coupon?: { code: string; type: string; discount: number };
  refundedAmount?: number;
  paymentIntentId?: string;
  /** Some responses expose presence instead of the raw intent id. */
  hasPaymentIntent?: boolean;
  deliveredAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IReturnRequest {
  _id: string;
  order: IReturnOrder | string;
  user?: IReturnCustomer | string;
  status: ReturnStatus;
  items: IReturnItem[];
  shippingReimbursement: number;
  refundTotal: number;
  adminNotes?: string;
  rejectionReason?: string;
  refund?: IReturnRefund;
  refundEvents?: IReturnRefundEvent[];
  requestedAt: string;
  approvedAt?: string;
  rejectedAt?: string;
  receivedAt?: string;
  refundedAt?: string;
  cancelledAt?: string;
  approvedBy?: IReturnActorRef;
  rejectedBy?: IReturnActorRef;
  receivedBy?: IReturnActorRef;
  cancelledBy?: IReturnActorRef;
  restockStatus?: ReturnRestockStatus;
  restockedAt?: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IReturnListItem {
  _id: string;
  order: IReturnOrderSummary | string;
  customer?: IReturnCustomer;
  status: ReturnStatus;
  refundTotal: number;
  itemCount?: number;
  items?: IReturnItem[];
  requestedAt: string;
  refundedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

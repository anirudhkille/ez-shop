import mongoose, { Schema } from "mongoose";

export const RETURN_STATUSES = [
  "requested",
  "approved",
  "rejected",
  "received",
  "refunded",
  "cancelled",
] as const;

export const RETURN_CONDITIONS = [
  "unopened",
  "opened_unused",
  "used",
  "damaged",
  "defective",
] as const;

export const RETURN_REASONS = [
  "size_fit",
  "changed_mind",
  "damaged",
  "defective",
  "wrong_item",
  "not_as_described",
  "other",
] as const;

const REFUND_PROVIDERS = ["stripe", "manual"] as const;

export const REFUND_METHODS = [
  "card",
  "cash",
  "bank_transfer",
  "upi",
  "store_credit",
  "manual",
] as const;

const REFUND_STATUSES = [
  "pending",
  "processing",
  "succeeded",
  "failed",
] as const;

const ITEM_RESTOCK_STATUSES = ["pending", "done", "skipped", "failed"] as const;

const RETURN_RESTOCK_STATUSES = [
  "pending",
  "processing",
  "done",
  "partial",
  "failed",
  "skipped",
] as const;

export type ReturnStatus = (typeof RETURN_STATUSES)[number];
export type ReturnCondition = (typeof RETURN_CONDITIONS)[number];
export type ReturnReason = (typeof RETURN_REASONS)[number];
export type RefundProvider = (typeof REFUND_PROVIDERS)[number];
export type RefundMethod = (typeof REFUND_METHODS)[number];
export type RefundStatus = (typeof REFUND_STATUSES)[number];
type ItemRestockStatus = (typeof ITEM_RESTOCK_STATUSES)[number];
export type ReturnRestockStatus = (typeof RETURN_RESTOCK_STATUSES)[number];
type RefundSource = "admin" | "stripe_webhook";

export interface IReturnItem {
  orderLineId: string;
  product: mongoose.Types.ObjectId | string;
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
  photos: string[];
  restock: ItemRestockStatus;
  restockedAt?: Date;
  restockNote?: string;
}

export interface IReturnRefund {
  provider: RefundProvider;
  method: RefundMethod;
  amount: number;
  status: RefundStatus;
  reference?: string;
  processedBy?: mongoose.Types.ObjectId | string;
  processedAt?: Date;
  notes?: string;
  attempt: number;
}

export interface IRefundEvent {
  at: Date;
  source: RefundSource;
  eventId?: string;
  type: string;
  provider: RefundProvider;
  amount?: number;
  status?: RefundStatus;
  reference?: string;
  note?: string;
  actor?: mongoose.Types.ObjectId | string;
}

export interface IReturnRequest {
  order: mongoose.Types.ObjectId | string;
  user: mongoose.Types.ObjectId | string;
  status: ReturnStatus;
  items: IReturnItem[];
  shippingReimbursement: number;
  refundTotal: number;
  adminNotes?: string;
  rejectionReason?: string;
  refund?: IReturnRefund;
  refundEvents: IRefundEvent[];
  requestedAt: Date;
  approvedAt?: Date;
  rejectedAt?: Date;
  receivedAt?: Date;
  refundedAt?: Date;
  cancelledAt?: Date;
  approvedBy?: mongoose.Types.ObjectId | string;
  rejectedBy?: mongoose.Types.ObjectId | string;
  receivedBy?: mongoose.Types.ObjectId | string;
  cancelledBy?: mongoose.Types.ObjectId | string;
  restockStatus: ReturnRestockStatus;
  restockedAt?: Date;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const returnItemSchema = new Schema<IReturnItem>(
  {
    orderLineId: { type: String, required: true },
    product: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    productName: { type: String, required: true },
    productImage: String,
    variantId: String,
    size: String,
    color: String,
    sku: String,
    quantity: { type: Number, required: true, min: 1 },
    orderedQuantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    grossAmount: { type: Number, required: true, min: 0 },
    allocatedDiscount: { type: Number, required: true, min: 0 },
    refundAmount: { type: Number, required: true, min: 0 },
    condition: {
      type: String,
      enum: RETURN_CONDITIONS,
      required: true,
    },
    reason: {
      type: String,
      enum: RETURN_REASONS,
      required: true,
    },
    photos: { type: [String], default: [] },
    restock: {
      type: String,
      enum: ITEM_RESTOCK_STATUSES,
      default: "pending",
    },
    restockedAt: Date,
    restockNote: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const refundSchema = new Schema<IReturnRefund>(
  {
    provider: { type: String, enum: REFUND_PROVIDERS, required: true },
    method: { type: String, enum: REFUND_METHODS, required: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: REFUND_STATUSES, required: true },
    reference: String,
    processedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    processedAt: Date,
    notes: { type: String, maxlength: 2000 },
    attempt: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const refundEventSchema = new Schema<IRefundEvent>(
  {
    at: { type: Date, default: () => new Date() },
    source: { type: String, enum: ["admin", "stripe_webhook"], required: true },
    eventId: String,
    type: { type: String, required: true },
    provider: { type: String, enum: REFUND_PROVIDERS, required: true },
    amount: Number,
    status: { type: String, enum: REFUND_STATUSES },
    reference: String,
    note: { type: String, maxlength: 1000 },
    actor: { type: Schema.Types.ObjectId, ref: "Admin" },
  },
  { _id: false },
);

const returnSchema = new Schema<IReturnRequest>(
  {
    order: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: RETURN_STATUSES,
      default: "requested",
      required: true,
    },
    items: {
      type: [returnItemSchema],
      validate: {
        validator: (items: IReturnItem[]) =>
          items.length > 0 && items.length <= 20,
        message: "A return must have between 1 and 20 items",
      },
    },
    shippingReimbursement: { type: Number, default: 0, min: 0 },
    refundTotal: { type: Number, default: 0, min: 0 },
    adminNotes: { type: String, maxlength: 2000 },
    rejectionReason: { type: String, maxlength: 500 },
    refund: { type: refundSchema },
    refundEvents: { type: [refundEventSchema], default: [] },
    requestedAt: { type: Date, default: () => new Date() },
    approvedAt: Date,
    rejectedAt: Date,
    receivedAt: Date,
    refundedAt: Date,
    cancelledAt: Date,
    approvedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    rejectedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    receivedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    cancelledBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    restockStatus: {
      type: String,
      enum: RETURN_RESTOCK_STATUSES,
      default: "pending",
    },
    restockedAt: Date,
    idempotencyKey: String,
  },
  { timestamps: true },
);

returnSchema.index({ user: 1, createdAt: -1 });
returnSchema.index({ status: 1, createdAt: -1 });
returnSchema.index({ "items.orderLineId": 1 });
returnSchema.index({ "refund.reference": 1 }, { sparse: true });
returnSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

const ReturnRequest = mongoose.model<IReturnRequest>(
  "ReturnRequest",
  returnSchema,
);

export default ReturnRequest;

import mongoose from "mongoose";

export interface IOrderProduct {
  _id?: mongoose.Types.ObjectId | string;
  product: mongoose.Types.ObjectId | string;
  quantity: number;
  price: number;
  variantId?: string;
  size?: string;
}

export type DeliveryMethod = "standard" | "express" | "same-day";
type PaymentStatus = "pending" | "paid" | "failed";
type PaymentType = "cod" | "card";
type OrderStatus = "processing" | "shipped" | "delivered";

export interface IOrder {
  user?: mongoose.Types.ObjectId | string | null;
  name?: string;
  email?: string;
  phone?: string;
  products: IOrderProduct[];
  address?: {
    name: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    phone: string;
  };
  deliveryMethod?: DeliveryMethod;
  subtotal?: number;
  discount?: number;
  coupon?: {
    code: string;
    type: string;
    discount: number;
  };
  deliveryCharge?: number;
  totalAmount?: number;
  paymentStatus?: PaymentStatus;
  paymentType?: PaymentType;
  paymentIntentId?: string;
  sessionId?: string;
  orderStatus?: OrderStatus;
  /** Set once the order first becomes delivered; never cleared afterwards. */
  deliveredAt?: Date;
  /** Sum of succeeded return refunds, for net revenue reporting. */
  refundedAmount?: number;
  /** Short internal lease that serializes return creation for this order. */
  returnLockAt?: Date;
  /** Set once the sale is confirmed, so a webhook retry cannot decrement twice. */
  stockClaimed?: boolean;
  stockConflict?: boolean;
  /** Set once the confirmation mail has gone out. */
  confirmationSent?: boolean;
}

const orderSchema = new mongoose.Schema<IOrder>(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    name: String,
    email: String,
    phone: String,
    products: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
        // IOrderProduct has always declared these, and the invoice snapshots
        // them, but the schema omitted them — Mongoose strict mode stripped
        // them on write, so no order ever recorded which variant was bought.
        variantId: { type: String },
        size: { type: String },
      },
    ],
    address: {
      name: String,
      addressLine1: String,
      addressLine2: String,
      city: String,
      state: String,
      zipCode: String,
      country: String,
      phone: String,
    },
    deliveryMethod: {
      type: String,
      enum: ["standard", "express", "same-day"],
      default: "standard",
    },
    subtotal: Number,
    discount: Number,
    coupon: {
      code: String,
      type: String,
      discount: Number,
    },
    deliveryCharge: Number,
    totalAmount: Number,
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
    },
    paymentType: {
      type: String,
      enum: ["cod", "card"],
      required: true,
    },
    paymentIntentId: String,
    sessionId: String,
    orderStatus: {
      type: String,
      enum: ["processing", "shipped", "delivered"],
      default: "processing",
    },
    deliveredAt: Date,
    refundedAmount: { type: Number, default: 0, min: 0 },
    returnLockAt: Date,
    stockClaimed: { type: Boolean, default: false },
    // A captured payment that could not reserve stock. Stops webhook retries
    // and marks the order for manual reconciliation.
    stockConflict: { type: Boolean, default: false },
    confirmationSent: { type: Boolean, default: false },
  },
  { timestamps: true },
);

orderSchema.index({ user: 1, orderStatus: 1, deliveredAt: -1 });

export default mongoose.model<IOrder>("Order", orderSchema);

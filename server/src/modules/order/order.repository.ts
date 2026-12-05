import type { IOrder } from "@/modules/order/order.model";
import Order from "@/modules/order/order.model";
import { escapeRegex } from "@/validation/common.schema";
import type { QueryFilter } from "mongoose";
import { Types } from "mongoose";

export const create = async (data: Partial<IOrder>) => {
  return await Order.create(data);
};

/**
 * Flips a one-shot flag atomically. Stripe can deliver two events for the same
 * order at once, so the winner is decided in the database, not in memory.
 */
const claimOnce = async (
  orderId: string,
  field: "stockClaimed" | "confirmationSent",
) =>
  await Order.findOneAndUpdate(
    { _id: orderId, [field]: { $ne: true } },
    { $set: { [field]: true } },
    { new: true },
  );

export const claimStockFlag = (orderId: string) =>
  claimOnce(orderId, "stockClaimed");

export const claimConfirmationFlag = (orderId: string) =>
  claimOnce(orderId, "confirmationSent");

/** A failed event must never overwrite a payment that another event just paid. */
export const markPaymentFailedIfNotPaid = async (orderId: string) =>
  await Order.updateOne(
    { _id: orderId, paymentStatus: { $ne: "paid" } },
    { $set: { paymentStatus: "failed" } },
  );

/** Sweeps app orders whose sheet was closed without a webhook event. */
export const failStalePendingCardOrders = async (userId: string) => {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);

  await Order.updateMany(
    {
      user: userId,
      paymentType: "card",
      paymentStatus: "pending",
      // App orders carry a PaymentIntent; web orders carry a Checkout session.
      paymentIntentId: { $exists: true, $ne: null },
      sessionId: { $exists: false },
      createdAt: { $lt: cutoff },
    },
    { $set: { paymentStatus: "failed" } },
  );
};

const BUYER_FIELDS = "name email phone";

const withResolvedBuyer = <
  T extends {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  },
>(
  order: T,
) => {
  const buyer = (order as { user?: unknown }).user as
    { name?: string; email?: string; phone?: string } | null | undefined;

  return {
    ...order,
    name: order.name ?? buyer?.name,
    email: order.email ?? buyer?.email,
    phone: order.phone ?? buyer?.phone,
  };
};

export const find = async (
  skip: number,
  limit: number,
  filter: QueryFilter<IOrder> = {},
) => {
  const orders = await Order.find(filter)
    .populate("user", BUYER_FIELDS)
    .skip(skip)
    .limit(limit)
    .lean();

  return orders.map(withResolvedBuyer);
};

export const countDocuments = async (filter: QueryFilter<IOrder> = {}) => {
  return await Order.countDocuments(filter);
};

export const revenueByStatus = async () => {
  const rows = await Order.aggregate<{
    _id: string;
    total: number;
    refunded: number;
    count: number;
  }>([
    {
      $group: {
        _id: "$paymentStatus",
        total: { $sum: "$totalAmount" },
        refunded: { $sum: { $ifNull: ["$refundedAmount", 0] } },
        count: { $sum: 1 },
      },
    },
  ]);

  return rows.reduce(
    (acc, row) => {
      acc[row._id ?? "pending"] = {
        revenue: row.total ?? 0,
        refunded: row.refunded ?? 0,
        count: row.count,
      };
      return acc;
    },
    {} as Record<string, { revenue: number; refunded: number; count: number }>,
  );
};

/**
 * Fields the account orders list renders. Deliberately excludes the
 * denormalised guest PII (`name`, `email`, `phone`, `address`) and the payment
 * internals (`paymentIntentId`, `sessionId`) — the list has no use for them and
 * they are only needed by the single-order and invoice reads.
 *
 * `products` must stay in the projection or the populate below has nothing to
 * attach to.
 */
const MY_ORDER_FIELDS =
  "_id createdAt orderStatus paymentStatus paymentType deliveryMethod " +
  "subtotal discount deliveryCharge totalAmount coupon products";

export const findByUser = async (
  userId: string,
  skip: number,
  limit: number,
) => {
  // Newest first. lean() skips hydration on this read-only listing.
  return await Order.find({ user: userId })
    .select(MY_ORDER_FIELDS)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate("products.product", "name image price slug")
    .lean();
};

export const countByUser = async (userId: string) => {
  return await Order.countDocuments({ user: userId });
};

export const hasPurchased = async (
  userId: string,
  productId: string,
): Promise<boolean> => {
  const found = await Order.exists({
    user: userId,
    "products.product": productId,
    paymentStatus: "paid",
  });

  return found !== null;
};

export const countByUserAndCoupon = async (userId: string, code: string) => {
  return await Order.countDocuments({
    user: userId,
    "coupon.code": code,
  });
};

/** Lifetime value for a customer, used by the admin user detail view. */
export const statsByUser = async (userId: string) => {
  const [row] = await Order.aggregate<{
    orderCount: number;
    totalSpent: number;
    itemCount: number;
    lastOrderAt: Date | null;
  }>([
    { $match: { user: new Types.ObjectId(String(userId)) } },
    {
      $group: {
        _id: null,
        orderCount: { $sum: 1 },
        totalSpent: { $sum: "$totalAmount" },
        itemCount: { $sum: { $sum: "$products.quantity" } },
        lastOrderAt: { $max: "$createdAt" },
      },
    },
  ]);

  return {
    orderCount: row?.orderCount ?? 0,
    totalSpent: Math.round((row?.totalSpent ?? 0) * 100) / 100,
    itemCount: row?.itemCount ?? 0,
    lastOrderAt: row?.lastOrderAt ?? null,
  };
};

export const recentByUser = async (userId: string, limit = 10) => {
  return await Order.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate("products.product", "name image price slug");
};

export const findById = async (id: string) => {
  return await Order.findById(id);
};

export const findByIdLean = async (id: string) => {
  return await Order.findById(id).lean();
};

export const findByIdPopulated = async (
  id: string | Types.ObjectId,
  { includeBuyer = false }: { includeBuyer?: boolean } = {},
) => {
  const base = Order.findById(id).populate(
    "products.product",
    "name image price slug",
  );

  if (!includeBuyer) return await base;

  const order = await base.populate("user", BUYER_FIELDS).lean();

  return order ? withResolvedBuyer(order) : null;
};

export const findOnePopulated = async (filter: QueryFilter<IOrder>) => {
  return await Order.findOne(filter).populate(
    "products.product",
    "name image price slug",
  );
};

/** Return creation needs variant colour and size SKUs on the product snapshot. */
export const findByIdForReturn = async (id: string) => {
  return await Order.findById(id)
    .populate(
      "products.product",
      "name image price slug variants._id variants.color variants.sizes.size variants.sizes.sku",
    )
    .populate("user", BUYER_FIELDS);
};

export const findIdsByBuyerSearch = async (search: string, limit = 200) => {
  const pattern = new RegExp(escapeRegex(search), "i");
  const orders = await Order.find({
    $or: [{ name: pattern }, { email: pattern }, { phone: pattern }],
  })
    .select("_id")
    .limit(limit)
    .lean();

  return orders.map((order) => String(order._id));
};

export const incrementRefundedAmount = async (
  orderId: string,
  amount: number,
) => {
  return await Order.updateOne(
    { _id: orderId },
    { $inc: { refundedAmount: Math.round(amount * 100) / 100 } },
  );
};

export const acquireReturnLock = async (
  orderId: string,
  lease: Date,
  now = new Date(),
) => {
  return await Order.findOneAndUpdate(
    {
      _id: orderId,
      $or: [
        { returnLockAt: { $exists: false } },
        { returnLockAt: null },
        { returnLockAt: { $lt: now } },
      ],
    },
    { $set: { returnLockAt: lease } },
    { new: true },
  );
};

export const releaseReturnLock = async (orderId: string, lease: Date) => {
  return await Order.updateOne(
    { _id: orderId, returnLockAt: lease },
    { $unset: { returnLockAt: 1 } },
  );
};

export const findByIdAndUpdate = async (
  id: string,
  updates: Partial<IOrder>,
) => {
  return await Order.findByIdAndUpdate(id, updates, { new: true });
};

export const deleteById = async (id: string) => {
  return await Order.findByIdAndDelete(id);
};

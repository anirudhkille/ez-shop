import type { IOrder } from "@/modules/order/order.model";
import Order from "@/modules/order/order.model";
import type { TransactionSession } from "@/utils/transaction";
import type { QueryFilter, Types } from "mongoose";

export {
  findIdsByBuyerSearch,
  recentByUser,
  statsByUser,
} from "@/modules/order/order.stats.repository";

export const create = async (
  data: Partial<IOrder>,
  session: TransactionSession = null,
) => {
  const order = new Order(data);
  await order.save(session ? { session } : undefined);
  return order;
};

/**
 * Flips a one-shot flag atomically. Stripe can deliver two events for the same
 * order at once, so the winner is decided in the database, not in memory.
 */
const claimOnce = async (
  orderId: string,
  field: "stockClaimed" | "confirmationSent",
  session: TransactionSession = null,
) =>
  await Order.findOneAndUpdate(
    { _id: orderId, [field]: { $ne: true } },
    { $set: { [field]: true } },
    { new: true, ...(session ? { session } : {}) },
  );

export const claimStockFlag = (
  orderId: string,
  session: TransactionSession = null,
) => claimOnce(orderId, "stockClaimed", session);

export const claimConfirmationFlag = (
  orderId: string,
  session: TransactionSession = null,
) => claimOnce(orderId, "confirmationSent", session);

/**
 * Releases a claim when its side effect failed. Retries can then run the work
 * again instead of treating a crashed attempt as a completed one.
 */
export const releaseStockFlag = async (
  orderId: string,
  session: TransactionSession = null,
) =>
  await Order.updateOne(
    { _id: orderId },
    { $set: { stockClaimed: false } },
    session ? { session } : {},
  );

export const markStockConflict = async (
  orderId: string,
  session: TransactionSession = null,
) =>
  await Order.updateOne(
    { _id: orderId },
    { $set: { stockConflict: true } },
    session ? { session } : {},
  );

export const releaseConfirmationFlag = async (
  orderId: string,
  session: TransactionSession = null,
) =>
  await Order.updateOne(
    { _id: orderId },
    { $set: { confirmationSent: false } },
    session ? { session } : {},
  );

/**
 * A failed event must never overwrite a payment that another event just paid.
 * Only a pending order transitions, and the pre-update document is returned so
 * the caller can release its coupon exactly once.
 */
export const markPaymentFailedIfNotPaid = async (orderId: string) =>
  await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: "pending" },
    { $set: { paymentStatus: "failed" } },
    { new: false },
  )
    .select("coupon.code")
    .lean();

/** Sweeps app orders whose sheet was closed without a webhook event. */
export const failStalePendingCardOrders = async (userId: string) => {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);

  const stale = await Order.find({
    user: userId,
    paymentType: "card",
    paymentStatus: "pending",
    // App orders carry a PaymentIntent; web orders carry a Checkout session.
    paymentIntentId: { $exists: true, $ne: null },
    sessionId: { $exists: false },
    createdAt: { $lt: cutoff },
  })
    .select("_id")
    .lean();

  const releasedCouponCodes: string[] = [];

  for (const row of stale) {
    const failed = await Order.findOneAndUpdate(
      { _id: row._id, paymentStatus: "pending" },
      { $set: { paymentStatus: "failed" } },
      { new: false },
    )
      .select("coupon.code")
      .lean();

    if (failed?.coupon?.code) {
      releasedCouponCodes.push(failed.coupon.code);
    }
  }

  return releasedCouponCodes;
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
    .sort({ createdAt: -1 })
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

/**
 * Order lines snapshot the product's main image URL. Deleting that object would
 * break the images on historical order pages, so callers check before removal.
 */
export const isImageReferencedByOrders = async (url: string) => {
  const found = await Order.exists({ "products.image": url });

  return found !== null;
};

export const countByUserAndCoupon = async (
  userId: string,
  code: string,
  session: TransactionSession = null,
) => {
  const query = Order.countDocuments({
    user: userId,
    "coupon.code": code,
    // Failed payments release the coupon, so they must not count against the
    // customer's per-user redemption limit either.
    paymentStatus: { $ne: "failed" },
  });
  if (session) query.session(session);
  return await query;
};

export const findById = async (
  id: string,
  session: TransactionSession = null,
) => {
  const query = Order.findById(id);
  if (session) query.session(session);
  return await query;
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

/**
 * Reconciles the denormalized order total with the refund ledger. `$max` makes
 * webhook and admin retries idempotent: a replayed refund can never double the
 * amount, and a stale retry can never lower a total that was already recorded.
 */
export const setRefundedAmountAtLeast = async (
  orderId: string,
  amount: number,
  session: TransactionSession = null,
) => {
  return await Order.updateOne(
    { _id: orderId },
    { $max: { refundedAmount: Math.round(amount * 100) / 100 } },
    session ? { session } : {},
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

export const deleteById = async (
  id: string,
  session: TransactionSession = null,
) => {
  const query = Order.findByIdAndDelete(id);
  if (session) query.session(session);
  return await query;
};

import { AppError } from "@/utils/app-error";
import * as couponRepository from "@/modules/coupon/coupon.repository";
import * as orderRepository from "@/modules/order/order.repository";
import type { ICoupon } from "@/modules/coupon/coupon.model";
import type { TransactionSession } from "@/utils/transaction";

const round2 = (value: number): number => Math.round(value * 100) / 100;

export const createCoupon = async (data: Partial<ICoupon>) => {
  const existing = await couponRepository.findByCode(data.code as string);

  if (existing) {
    throw new AppError("A coupon with this code already exists", 409);
  }

  return await couponRepository.create(data);
};

export const getCoupons = async (page = 1, limit = 10, search?: string) => {
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    couponRepository.findAll(skip, limit, search),
    couponRepository.countDocuments(search),
  ]);

  return {
    items,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getCouponById = async (id: string) => {
  const coupon = await couponRepository.findById(id);

  if (!coupon) {
    throw new AppError("Coupon not found", 404);
  }

  return coupon;
};

export const updateCoupon = async (id: string, data: Partial<ICoupon>) => {
  const updated = await couponRepository.updateById(id, data);

  if (!updated) {
    throw new AppError("Coupon not found", 404);
  }

  return updated;
};

export const deleteCoupon = async (id: string) => {
  const deleted = await couponRepository.deleteById(id);

  if (!deleted) {
    throw new AppError("Coupon not found", 404);
  }

  return deleted;
};

const assertUsable = (coupon: ICoupon, subtotal: number): void => {
  if (!coupon.active) {
    throw new AppError("This coupon is no longer active", 400);
  }

  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    throw new AppError("This coupon has expired", 400);
  }

  if (coupon.maxUses !== undefined && coupon.usedCount >= coupon.maxUses) {
    throw new AppError("This coupon has reached its usage limit", 400);
  }

  const minimum = coupon.minOrderValue ?? 0;

  if (subtotal < minimum) {
    throw new AppError(
      `This coupon requires a minimum order of ₹${minimum}`,
      400,
    );
  }
};

/**
 * Pure discount maths, exported so it can be unit tested without a database.
 * `coupon` only needs the fields that affect the amount.
 */
export const computeDiscount = (
  coupon: Pick<ICoupon, "type" | "value" | "maxDiscountAmount">,
  subtotal: number,
): number => {
  const raw =
    coupon.type === "percentage"
      ? (subtotal * coupon.value) / 100
      : coupon.value;

  const capped =
    coupon.maxDiscountAmount !== undefined
      ? Math.min(raw, coupon.maxDiscountAmount)
      : raw;

  // Never discount below zero, and never exceed the subtotal itself.
  return round2(Math.max(0, Math.min(capped, subtotal)));
};

/**
 * Validates a coupon against an order subtotal and returns the discount.
 * Throws AppError with a customer-readable reason when the coupon cannot be used.
 */
export const evaluateCoupon = async (
  code: string,
  subtotal: number,
  userId?: string | null,
  session: TransactionSession = null,
) => {
  const coupon = await couponRepository.findByCode(code, session);

  if (!coupon) {
    throw new AppError("Invalid coupon code", 400);
  }

  assertUsable(coupon, subtotal);

  if (coupon.maxUsesPerUser !== undefined && userId) {
    const used = await orderRepository.countByUserAndCoupon(
      userId,
      coupon.code,
      session,
    );

    if (used >= coupon.maxUsesPerUser) {
      throw new AppError(
        "You have already used this coupon the maximum number of times",
        400,
      );
    }
  }

  return {
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    discount: computeDiscount(coupon, subtotal),
  };
};

/**
 * Claims a use of the coupon. Call after the order is persisted so a failed
 * order never burns a use. Returns false if the coupon was exhausted in the
 * meantime, in which case the caller must abandon the order.
 */
const claimCouponUse = async (
  code: string,
  session: TransactionSession = null,
): Promise<boolean> => {
  const coupon = await couponRepository.findByCode(code, session);

  if (!coupon) return false;

  const claimed = await couponRepository.claimUse(String(coupon._id), session);

  return claimed !== null;
};

const releaseCouponUse = async (
  code: string,
  session: TransactionSession = null,
): Promise<void> => {
  const coupon = await couponRepository.findByCode(code, session);

  if (coupon) {
    await couponRepository.releaseUse(String(coupon._id), session);
  }
};

/**
 * Releases a claim that `withCouponClaim` took when a later checkout step (such
 * as the stock deduction) fails. Callers must only release after the order that
 * consumed the claim is gone.
 */
export const releaseCouponClaim = async (
  code: string | undefined,
  session: TransactionSession = null,
): Promise<void> => {
  if (!code) return;

  await releaseCouponUse(code, session);
};

/**
 * Creates the order while holding a claim on the coupon's usage.
 *
 * The claim is taken before the write so a coupon that ran out mid-checkout
 * never produces an order, and it is released again if the write throws so a
 * failed order never burns a redemption.
 *
 * Inside a transaction (`session !== null`) the claim and the order write are
 * one atomic unit: if `create` throws, the transaction abort rolls the claim
 * back, so no separate release write is needed or wanted.
 */
export const withCouponClaim = async <T>(
  code: string | undefined,
  create: () => Promise<T>,
  session: TransactionSession = null,
): Promise<T> => {
  if (!code) return create();

  const claimed = await claimCouponUse(code, session);

  if (!claimed) {
    throw new AppError("This coupon has just reached its usage limit", 400);
  }

  try {
    return await create();
  } catch (error) {
    if (!session) {
      await releaseCouponUse(code);
    }
    throw error;
  }
};

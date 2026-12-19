import type { QueryFilter } from "mongoose";

import { AppError } from "@/utils/app-error";
import { logger } from "@/config/logger";
import * as addressRepository from "@/modules/address/address.repository";
import * as cartRepository from "@/modules/cart/cart.repository";
import * as orderRepository from "@/modules/order/order.repository";
import * as reviewRepository from "@/modules/review/review.repository";
import * as reviewService from "@/modules/review/review.service";
import * as sessionRepository from "@/modules/user/session.repository";
import * as userRepository from "@/modules/user/user.repository";
import * as wishlistRepository from "@/modules/wishlist/wishlist.repository";
import type { IUser } from "@/modules/user/user.model";
import { escapeRegex } from "@/validation/common.schema";

export const getAllUsers = async (
  page = 1,
  limit = 10,
  query: { search?: string; role?: string } = {},
) => {
  const skip = (page - 1) * limit;

  const filter: QueryFilter<IUser> = {};

  if (query.role) {
    filter.role = query.role;
  }

  const search = query.search?.trim();
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
  }

  const [users, total] = await Promise.all([
    userRepository.findAll(skip, limit, "-password -tokenVersion", filter),
    userRepository.countDocuments(filter),
  ]);

  return {
    items: users,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getUserById = async (id: string) => {
  const user = await userRepository.findById(id, "-password -tokenVersion");

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
};

/** Shape the admin user detail view needs for a wishlist product. */
interface TAdminWishlistProduct {
  _id: string;
  name: string;
  slug?: string;
  image?: string;
  price: number;
  discountPrice?: number;
  publish?: boolean;
  stock?: number;
}

/**
 * Everything the admin needs about one customer in a single request: profile,
 * lifetime value, recent orders, wishlist and saved addresses.
 */
export const getUserAdminDetail = async (id: string) => {
  const user = await userRepository.findById(id, "-password -tokenVersion");

  if (!user) {
    throw new AppError("User not found", 404);
  }

  const [stats, orders, wishlist, addresses] = await Promise.all([
    orderRepository.statsByUser(id),
    orderRepository.recentByUser(id, 10),
    wishlistRepository.findOnePopulated({ user: id }),
    addressRepository.findByUser(id),
  ]);

  // The wishlist query uses .lean(), so populated products arrive as plain
  // objects rather than documents. Unpopulated refs are filtered out.
  const wishlistItems = (
    (wishlist?.products ?? []) as unknown as TAdminWishlistProduct[]
  ).filter((product) => !!product && typeof product === "object");

  return {
    user: user.toObject(),
    stats: {
      ...stats,
      averageOrderValue:
        stats.orderCount > 0
          ? Math.round((stats.totalSpent / stats.orderCount) * 100) / 100
          : 0,
      wishlistCount: wishlistItems.length,
      addressCount: addresses.length,
    },
    orders: orders.map((order) => order.toObject()),
    wishlist: wishlistItems,
    addresses: addresses.map((address) => address.toObject()),
  };
};

export const deleteUserById = async (id: string) => {
  const user = await userRepository.findById(id);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  const reviewedProducts = await reviewRepository.findProductIdsByUser(id);

  // Orders and invoices are financial records and are intentionally retained.
  // Everything that belongs to the person is removed with the account.
  await Promise.all([
    addressRepository.deleteByUser(id),
    cartRepository.deleteByUser(id),
    wishlistRepository.deleteByUser(id),
    sessionRepository.deleteForUser(id, user.email),
    reviewRepository.deleteByUser(id),
  ]);

  await userRepository.deleteById(id);

  try {
    await Promise.all(
      reviewedProducts.map((productId) =>
        reviewService.syncProductRating(String(productId)),
      ),
    );
  } catch (error) {
    // The account is already gone; a stale aggregate is repairable, a failed
    // deletion is not. Leave a trail for the reconciliation job.
    logger.error(
      { error, userId: id, productIds: reviewedProducts },
      "Failed to resync product ratings after deleting a user",
    );
  }

  return { deleted: true };
};

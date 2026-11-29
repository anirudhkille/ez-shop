import type { QueryFilter } from "mongoose";

import { AppError } from "@/utils/app-error";
import * as addressRepository from "@/modules/address/address.repository";
import * as orderRepository from "@/modules/order/order.repository";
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
    userRepository.findAll(skip, limit, "-password", filter),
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
  const user = await userRepository.findById(id, "-password");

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
  const user = await userRepository.findById(id, "-password");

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
  const user = await userRepository.deleteById(id);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return { deleted: true };
};

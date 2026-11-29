import type { QueryFilter } from "mongoose";
import type { IWishlist } from "@/modules/wishlist/wishlist.model";
import Wishlist from "@/modules/wishlist/wishlist.model";

export const findOne = async (filter: QueryFilter<IWishlist>) => {
  return await Wishlist.findOne(filter);
};

export const findOneLean = async (filter: QueryFilter<IWishlist>) => {
  return await Wishlist.findOne(filter).lean();
};

export const findOnePopulated = async (filter: QueryFilter<IWishlist>) => {
  return await Wishlist.findOne(filter).populate("products").lean();
};

export const create = async (data: Partial<IWishlist>) => {
  return await Wishlist.create(data);
};

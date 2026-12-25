import { Types, type PipelineStage, type QueryFilter } from "mongoose";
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

export const deleteByUser = async (userId: string) => {
  return await Wishlist.deleteOne({ user: userId });
};

/**
 * Adds or removes a product in one round trip. A pipeline update keeps the
 * read and write atomic, so concurrent toggles cannot overwrite each other.
 */
export const toggleProduct = async (userId: string, productId: string) => {
  const id = new Types.ObjectId(productId);
  const pipeline: PipelineStage[] = [
    {
      $set: {
        products: {
          $cond: [
            { $in: [id, { $ifNull: ["$products", []] }] },
            { $setDifference: [{ $ifNull: ["$products", []] }, [id]] },
            { $setUnion: [{ $ifNull: ["$products", []] }, [id]] },
          ],
        },
      },
    },
  ];

  const toggle = () =>
    Wishlist.findOneAndUpdate({ user: userId }, pipeline, {
      upsert: true,
      new: true,
      updatePipeline: true,
    });

  try {
    return await toggle();
  } catch (error) {
    // Two first toggles can both attempt the upsert; the loser retries as an
    // ordinary update against the document the winner created.
    if (!isDuplicateKey(error)) throw error;

    return await toggle();
  }
};

const isDuplicateKey = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: number }).code === 11000;

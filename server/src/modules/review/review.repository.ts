import type { IReview, ReviewWithAuthor } from "@/modules/review/review.model";
import Review from "@/modules/review/review.model";
import type { UpdateQuery } from "mongoose";
import { Types } from "mongoose";
import type { TransactionSession } from "@/utils/transaction";

/**
 * An absent comment is unset rather than skipped. Mongoose strips undefined
 * keys from $set, so omitting it would silently leave the reviewer's previous
 * comment attached to a new rating.
 */
export const reviewUpdate = (data: {
  rating?: number;
  comment?: string;
}): UpdateQuery<IReview> => {
  const update: UpdateQuery<IReview> = { $set: {} };

  if (data.rating !== undefined) update.$set!.rating = data.rating;

  if (data.comment) {
    update.$set!.comment = data.comment;
  } else {
    update.$unset = { comment: 1 };
  }

  return update;
};

export const upsertForUser = async (
  userId: string,
  data: { product: string; rating: number; comment?: string },
  session: TransactionSession = null,
) => {
  return await Review.findOneAndUpdate(
    { product: data.product, user: userId },
    reviewUpdate(data),
    { upsert: true, new: true, ...(session ? { session } : {}) },
  ).populate("user", "name");
};

export const findByProduct = async (
  productId: string,
  skip: number,
  limit: number,
) => {
  return await Review.find({ product: productId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate("user", "name");
};

export const countByProduct = async (productId: string) => {
  return await Review.countDocuments({ product: productId });
};

export const summaryFor = async (
  productId: string,
  session: TransactionSession = null,
) => {
  const aggregate = Review.aggregate<{ average: number; count: number }>([
    { $match: { product: new Types.ObjectId(String(productId)) } },
    { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  if (session) aggregate.session(session);
  const [row] = await aggregate;

  return {
    rating: row ? Math.round(row.average * 100) / 100 : 0,
    reviewsCount: row?.count ?? 0,
  };
};

export const findOwnedByProductAndUser = async (
  productId: string,
  userId: string,
) => {
  return (await Review.findOne({ product: productId, user: userId }).populate(
    "user",
    "name",
  )) as ReviewWithAuthor | null;
};

export const findByIdAndUpdate = async (
  id: string | Types.ObjectId,
  userId: string,
  data: { rating?: number; comment?: string },
  session: TransactionSession = null,
) => {
  return await Review.findOneAndUpdate(
    { _id: id, user: userId },
    reviewUpdate(data),
    { new: true, ...(session ? { session } : {}) },
  ).populate("user", "name");
};

export const findByIdAndDelete = async (
  id: string,
  userId: string,
  session: TransactionSession = null,
) => {
  return await Review.findOneAndDelete(
    { _id: id, user: userId },
    session ? { session } : {},
  ).populate("user", "name");
};

export const findProductIdsByUser = async (userId: string) => {
  return (await Review.distinct("product", {
    user: userId,
  })) as Types.ObjectId[];
};

export const deleteByUser = async (userId: string) => {
  return await Review.deleteMany({ user: userId });
};

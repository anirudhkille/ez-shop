import { logger } from "@/config/logger";
import { AppError } from "@/utils/app-error";
import * as orderRepository from "@/modules/order/order.repository";
import * as productRepository from "@/modules/product/product.repository";
import * as reviewRepository from "@/modules/review/review.repository";
import type { IReview, ReviewWithAuthor } from "@/modules/review/review.model";
import { runInTransaction, type TransactionSession } from "@/utils/transaction";

export interface PublicReview {
  id: string;
  rating: number;
  comment?: string;
  createdAt: string;
  firstName: string;
  lastInitial?: string;
}

const initialOf = (name: string): string | undefined => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const last = parts[1];

  return last ? `${last.charAt(0).toUpperCase()}.` : undefined;
};

export const toPublicReview = (review: ReviewWithAuthor): PublicReview => {
  const parts = (review.user?.name ?? "").trim().split(/\s+/).filter(Boolean);

  return {
    id: String(review._id),
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt.toISOString(),
    firstName: parts[0] ?? "Anonymous",
    lastInitial: initialOf(review.user?.name ?? ""),
  };
};

export const syncProductRating = async (
  productId: string,
  session: TransactionSession = null,
) => {
  const summary = await reviewRepository.summaryFor(productId, session);

  if (session) {
    await productRepository.findByIdAndUpdate(
      productId,
      {
        rating: summary.rating,
        reviewsCount: summary.reviewsCount,
      },
      session,
    );
    return;
  }

  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await productRepository.findByIdAndUpdate(productId, {
        rating: summary.rating,
        reviewsCount: summary.reviewsCount,
      });
      return;
    } catch (error) {
      lastError = error;
    }
  }

  // The review itself is already saved. Failing the request would make the
  // user retry a write that succeeded; leave the aggregate for reconciliation.
  logger.error(
    { error: lastError, productId },
    "Failed to sync the product rating after a review change",
  );
};

export const postReview = async (
  userId: string,
  body: Pick<IReview, "product" | "rating" | "comment"> & { productId: string },
) => {
  const productId = String(body.productId);

  const purchased = await orderRepository.hasPurchased(userId, productId);

  if (!purchased) {
    throw new AppError("You can only review a product you have purchased", 403);
  }

  const review = await runInTransaction(
    async (session) => {
      const saved = await reviewRepository.upsertForUser(
        userId,
        {
          product: productId,
          rating: body.rating,
          comment: body.comment,
        },
        session,
      );

      await syncProductRating(productId, session);

      return saved;
    },
    { label: "postReview" },
  );

  return toPublicReview(review as ReviewWithAuthor);
};

export const getReviewByProduct = async (
  productId: string,
  limit: number,
  page: number,
) => {
  const skip = (page - 1) * limit;

  const [reviews, total] = await Promise.all([
    reviewRepository.findByProduct(productId, skip, limit),
    reviewRepository.countByProduct(productId),
  ]);

  return {
    items: (reviews as ReviewWithAuthor[]).map(toPublicReview),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getMyReview = async (productId: string, userId: string) => {
  const [review, canReview] = await Promise.all([
    reviewRepository.findOwnedByProductAndUser(productId, userId),
    orderRepository.hasPurchased(userId, productId),
  ]);

  return {
    review: review ? toPublicReview(review) : null,
    canReview,
  };
};

export const updateReview = async (
  id: string,
  userId: string,
  body: Pick<IReview, "rating" | "comment">,
) => {
  const review = await runInTransaction(
    async (session) => {
      const updated = await reviewRepository.findByIdAndUpdate(
        id,
        userId,
        body,
        session,
      );

      if (!updated) throw new AppError("Review not found", 404);

      await syncProductRating(String(updated.product), session);

      return updated;
    },
    { label: "updateReview" },
  );

  return toPublicReview(review as ReviewWithAuthor);
};

export const deleteReview = async (id: string, userId: string) => {
  await runInTransaction(
    async (session) => {
      const review = await reviewRepository.findByIdAndDelete(
        id,
        userId,
        session,
      );

      if (!review) throw new AppError("Review not found", 404);

      await syncProductRating(String(review.product), session);
    },
    { label: "deleteReview" },
  );

  return { deleted: true };
};

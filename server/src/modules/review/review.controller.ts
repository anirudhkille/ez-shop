import { asyncHandler } from "@/utils/async-handler";
import { param } from "@/utils/params";
import { sendResponse } from "@/utils/response";
import type { Request, Response } from "express";
import * as reviewService from "@/modules/review/review.service";

export const postReview = asyncHandler(async (req: Request, res: Response) => {
  const review = await reviewService.postReview(req.user!._id, req.body);

  return sendResponse(res, 201, "Review created successfully", review);
});

export const getMyReview = asyncHandler(async (req: Request, res: Response) => {
  const result = await reviewService.getMyReview(
    param(req.params.productId),
    req.user!._id,
  );

  return sendResponse(res, 200, "Your review fetched successfully", result);
});

export const getReviewByProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const limit = Number(req.query.limit) || 10;
    const page = Number(req.query.page) || 1;

    const result = await reviewService.getReviewByProduct(
      param(req.params.productId),
      limit,
      page,
    );

    return sendResponse(
      res,
      200,
      "Reviews fetched successfully",
      result.items,
      result.pagination,
    );
  },
);

export const updateReview = asyncHandler(
  async (req: Request, res: Response) => {
    const review = await reviewService.updateReview(
      param(req.params.id),
      req.user!._id,
      req.body,
    );

    return sendResponse(res, 200, "Review updated successfully", review);
  },
);

export const deleteReview = asyncHandler(
  async (req: Request, res: Response) => {
    const review = await reviewService.deleteReview(
      param(req.params.id),
      req.user!._id,
    );

    return sendResponse(res, 200, "Review deleted successfully", review);
  },
);

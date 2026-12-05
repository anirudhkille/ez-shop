import type { Request, Response } from "express";

import * as returnService from "@/modules/return/return.service";
import { asyncHandler } from "@/utils/async-handler";
import { param } from "@/utils/params";
import { sendResponse } from "@/utils/response";

export const createReturn = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await returnService.createReturn(req.user!._id, req.body);

    return sendResponse(res, 201, "Return request created", result);
  },
);

export const getMyReturns = asyncHandler(
  async (req: Request, res: Response) => {
    const limit = Number(req.query.limit) || 10;
    const page = Number(req.query.page) || 1;
    const result = await returnService.getMyReturns(
      req.user!._id,
      limit,
      page,
      req.query,
    );

    return sendResponse(
      res,
      200,
      "Returns fetched successfully",
      result.items,
      result.pagination,
    );
  },
);

export const getMyReturn = asyncHandler(async (req: Request, res: Response) => {
  const result = await returnService.getMyReturn(
    param(req.params.id),
    req.user!._id,
  );

  return sendResponse(res, 200, "Return fetched successfully", result);
});

export const cancelMyReturn = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await returnService.cancelMyReturn(
      param(req.params.id),
      req.user!._id,
    );

    return sendResponse(res, 200, "Return cancelled successfully", result);
  },
);

export const uploadReturnPhoto = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await returnService.uploadReturnPhoto(
      req.user!._id,
      req.file,
    );

    return sendResponse(res, 201, "Photo uploaded", {
      url: result.url,
      key: result.key,
    });
  },
);

export const getReturns = asyncHandler(async (req: Request, res: Response) => {
  const limit = Number(req.query.limit) || 10;
  const page = Number(req.query.page) || 1;
  const result = await returnService.getReturns(limit, page, req.query);

  return sendResponse(
    res,
    200,
    "Returns fetched successfully",
    result.items,
    result.pagination,
  );
});

export const getReturn = asyncHandler(async (req: Request, res: Response) => {
  const result = await returnService.getReturn(param(req.params.id));

  return sendResponse(res, 200, "Return fetched successfully", result);
});

export const updateReturnStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await returnService.updateReturnStatus(
      param(req.params.id),
      req.user!._id,
      req.body,
    );

    return sendResponse(res, 200, "Return updated successfully", result);
  },
);

export const refundReturn = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await returnService.refundReturn(
      param(req.params.id),
      req.user!._id,
      req.body,
    );

    return sendResponse(res, 200, "Refund processed successfully", result);
  },
);

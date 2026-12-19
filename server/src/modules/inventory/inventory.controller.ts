import type { Request, Response } from "express";

import * as inventoryService from "@/modules/inventory/inventory.service";
import type {
  InventoryForecastQuery,
  InventoryOverviewQuery,
  InventoryReorderQuery,
  InventoryStockQuery,
} from "@/modules/inventory/inventory.schema";
import { toThresholds } from "@/modules/inventory/inventory.schema";
import { asyncHandler } from "@/utils/async-handler";
import { param } from "@/utils/params";
import { sendResponse } from "@/utils/response";

export const getInventoryOverview = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as InventoryOverviewQuery;
    const result = await inventoryService.getInventoryOverview(
      toThresholds(query),
    );

    return sendResponse(
      res,
      200,
      "Inventory overview fetched successfully",
      result,
    );
  },
);

export const getStockHealth = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as InventoryStockQuery;
    const result = await inventoryService.getStockHealth(
      {
        page: query.page,
        limit: query.limit,
        status: query.status,
        search: query.search,
      },
      toThresholds(query),
    );

    // `sendResponse` carries the standard envelope; stock health also returns
    // the effective thresholds/window so clients can label the numbers.
    return res.status(200).json({
      success: true,
      message: "Inventory stock health fetched successfully",
      data: result.items,
      pagination: result.pagination,
      meta: result.meta,
    });
  },
);

export const getProductForecast = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as InventoryForecastQuery;
    const productId =
      typeof req.params.productId === "string"
        ? param(req.params.productId)
        : query.productId;
    const result = await inventoryService.getProductForecast(
      productId,
      toThresholds(query),
    );

    return sendResponse(
      res,
      200,
      "Inventory forecast fetched successfully",
      result,
    );
  },
);

export const getReorderPlan = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as InventoryReorderQuery;
    const result = await inventoryService.getReorderPlan(
      query.limit,
      toThresholds(query),
    );

    return sendResponse(
      res,
      200,
      "Inventory reorder plan fetched successfully",
      result,
    );
  },
);

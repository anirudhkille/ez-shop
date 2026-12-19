import type { Request, Response } from "express";

import * as adminOpsService from "@/modules/admin-ops/admin-operations.service";
import {
  requestAuditContext,
  listAuditLogs,
  type AuditLogListQuery,
} from "@/modules/audit/audit.service";
import { asyncHandler } from "@/utils/async-handler";
import { sendResponse } from "@/utils/response";

export const getOverview = asyncHandler(
  async (_req: Request, res: Response) => {
    const result = await adminOpsService.getOverview();

    return sendResponse(
      res,
      200,
      "Operations overview fetched successfully",
      result,
    );
  },
);

export const getAttentionOrders = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await adminOpsService.getAttentionOrders({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 10,
    });

    return sendResponse(
      res,
      200,
      "Orders needing attention fetched successfully",
      result.items,
      result.pagination,
    );
  },
);

export const bulkUpdateOrderStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await adminOpsService.bulkUpdateOrderStatus(
      req.body,
      requestAuditContext(req),
    );

    return sendResponse(res, 200, "Bulk order status update completed", result);
  },
);

export const getAuditLogs = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await listAuditLogs(
      req.query as unknown as AuditLogListQuery,
    );

    return sendResponse(
      res,
      200,
      "Audit logs fetched successfully",
      result.items,
      result.pagination,
    );
  },
);

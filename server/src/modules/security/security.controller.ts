import type { Request, Response } from "express";

import { param } from "@/utils/params";
import { asyncHandler } from "@/utils/async-handler";
import { sendResponse } from "@/utils/response";
import * as securityAdminService from "@/modules/security/services/security.admin.service";
import { requestSecurityContext } from "@/modules/security/services/security.service";

export const getSecurityEvents = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as {
      page: number;
      limit: number;
      scope?: "user" | "admin";
      event?: string;
    };
    const result = await securityAdminService.listSecurityEvents(query);

    return sendResponse(
      res,
      200,
      "Security events fetched successfully",
      result.items,
      result.pagination,
    );
  },
);

export const getSecuritySessions = asyncHandler(
  async (req: Request, res: Response) => {
    const { limit } = req.query as unknown as { limit: number };
    const result = await securityAdminService.listActiveSessions(limit);

    return sendResponse(
      res,
      200,
      "Active sessions fetched successfully",
      result,
    );
  },
);

export const getSecurityLockouts = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as {
      page: number;
      limit: number;
      scope?: "user" | "admin";
      active?: boolean;
    };
    const result = await securityAdminService.listLockouts(query);

    return sendResponse(
      res,
      200,
      "Login lockouts fetched successfully",
      result.items,
      result.pagination,
    );
  },
);

export const deleteSecurityLockout = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await securityAdminService.unlockAccount(
      param(req.params.id),
      String(req.user!._id),
      requestSecurityContext(req),
    );

    return sendResponse(res, 200, "Account unlocked successfully", result);
  },
);

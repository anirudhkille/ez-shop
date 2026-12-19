import type { Request, Response, NextFunction } from "express";

import { sendResponse } from "@/utils/response";
import { isAccountActive } from "@/modules/security/security.policy";

interface AuthorizedAccount {
  role?: string;
  isActive?: boolean;
  status?: string;
}

export const authorize = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const account = req.user as unknown as AuthorizedAccount | undefined;

    if (
      !account ||
      typeof account.role !== "string" ||
      !roles.includes(account.role) ||
      !isAccountActive(account)
    ) {
      return sendResponse(res, 403, "Access denied", { code: "FORBIDDEN" });
    }

    next();
  };
};

import type { Request, Response, NextFunction } from "express";
import { Types } from "mongoose";
import * as userRepository from "@/modules/user/user.repository";
import * as adminRepository from "@/modules/admin/admin.repository";
import { recordAudit } from "@/modules/audit/audit.service";
import { asyncHandler } from "../utils/async-handler";
import { sendResponse } from "@/utils/response";
import {
  isTokenVersionCurrent,
  verifyAccessToken,
} from "@/utils/generate-token";
import { isAccountActive } from "@/modules/security/security.policy";

interface AuthAccount {
  _id: unknown;
  role?: string;
  isActive?: boolean;
  status?: string;
  tokenVersion?: number;
}

type LoadResult =
  | { ok: true; account: AuthAccount }
  | { ok: false; reason: "invalid" | "inactive" };

const ADMIN_AUTH_PROJECTION =
  "-password -refreshToken -resetPasswordToken -resetPasswordExpires";

const fetchAccount = async (claims: {
  _id: string;
  role: string;
}): Promise<AuthAccount | null> => {
  if (!Types.ObjectId.isValid(claims._id)) return null;

  let account: unknown = null;

  if (claims.role === "Admin") {
    account = await adminRepository.findById(claims._id, ADMIN_AUTH_PROJECTION);
  } else if (claims.role === "User") {
    account = await userRepository.findById(claims._id, "-password");
  }

  if (!account || typeof account !== "object") return null;
  return account as AuthAccount;
};

const validateAccount = (
  account: AuthAccount,
  claims: { role: string; tokenVersion: number },
): LoadResult => {
  // The account row is the source of truth for role, status and revocation.
  // A token whose role or tokenVersion no longer matches must be rejected.
  if (account.role !== claims.role) {
    return { ok: false, reason: "invalid" };
  }

  if (!isAccountActive(account)) {
    return { ok: false, reason: "inactive" };
  }

  if (!isTokenVersionCurrent(claims.tokenVersion, account.tokenVersion)) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, account };
};

const loadAccount = async (req: Request): Promise<LoadResult> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { ok: false, reason: "invalid" };
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return { ok: false, reason: "invalid" };

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch {
    return { ok: false, reason: "invalid" };
  }

  const account = await fetchAccount(claims);
  if (!account) return { ok: false, reason: "invalid" };

  return validateAccount(account, claims);
};

export const protect = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const result = await loadAccount(req);

    if (!result.ok) {
      if (result.reason === "inactive") {
        return sendResponse(res, 403, "Account is disabled", {
          code: "ACCOUNT_DISABLED",
        });
      }

      return sendResponse(res, 401, "Not authorized, no token", {
        code: "UNAUTHORIZED",
      });
    }

    req.user = result.account as unknown as Express.User;

    const account = result.account as AuthAccount;
    const mutatingMethods = new Set(["POST", "PATCH", "PUT", "DELETE"]);
    if (
      account.role === "Admin" &&
      mutatingMethods.has(req.method.toUpperCase())
    ) {
      const auditUser = req.user as {
        _id?: unknown;
        email?: string;
        name?: string;
      };
      const entityType =
        req.baseUrl.replace(/^\/api\//, "").split("/")[0] || "admin";
      res.on("finish", () => {
        if (res.statusCode >= 200 && res.statusCode < 400) {
          void recordAudit({
            actor: {
              id: auditUser._id,
              email: auditUser.email,
              name: auditUser.name,
            },
            action: `${req.method.toUpperCase()} ${req.baseUrl}${req.path}`,
            entityType,
            summary: `Admin ${req.method.toUpperCase()} ${req.originalUrl}`,
            ip: req.ip,
            userAgent: req.get("user-agent"),
          }).catch(() => undefined);
        }
      });
    }

    next();
  },
);

export const optionalAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const result = await loadAccount(req);
      if (result.ok) req.user = result.account as unknown as Express.User;
    } catch {
      // Optional auth must never turn an invalid/expired token into a 401.
    }
    next();
  },
);

import { AppError } from "@/utils/app-error";
import * as adminRepository from "@/modules/admin/admin.repository";
import * as sessionRepository from "@/modules/user/session.repository";
import * as securityRepository from "@/modules/security/security.repository";
import type { SecurityScope } from "@/modules/security/security.model";
import {
  isKnownSecurityEventName,
  logSecurityEvent,
  type SecurityContext,
} from "@/modules/security/services/security.service";

export interface PaginationQuery {
  page: number;
  limit: number;
}

const paginate = (total: number, page: number, limit: number) => ({
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});

export const listSecurityEvents = async (
  query: PaginationQuery & { scope?: SecurityScope; event?: string },
) => {
  const event =
    query.event && isKnownSecurityEventName(query.event)
      ? query.event
      : undefined;
  const filter = { scope: query.scope, event };
  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    securityRepository.listEvents(filter, skip, query.limit),
    securityRepository.countEvents(filter),
  ]);

  return { items, pagination: paginate(total, query.page, query.limit) };
};

export const listActiveSessions = async (limit = 50) => {
  const [userSessions, adminSessions] = await Promise.all([
    sessionRepository.listActiveRefreshSessions(limit),
    adminRepository.listActiveSessions(limit),
  ]);

  return {
    userSessions: userSessions.map((session) => ({
      userId: session.key.replace(/^refresh:/, ""),
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    })),
    adminSessions: adminSessions.map((admin) => ({
      adminId: String(admin._id),
      name: admin.name,
      email: admin.email,
      updatedAt: admin.updatedAt,
    })),
    limits: {
      maxUserSessions: limit,
      maxAdminSessions: limit,
    },
  };
};

export const listLockouts = async (
  query: PaginationQuery & { scope?: SecurityScope; active?: boolean },
) => {
  const activeOnly = query.active ?? true;
  const filter = { scope: query.scope, activeOnly };
  const skip = (query.page - 1) * query.limit;
  const now = Date.now();
  const [items, total] = await Promise.all([
    securityRepository.listLockouts(filter, skip, query.limit, now),
    securityRepository.countLockouts(filter, now),
  ]);

  return { items, pagination: paginate(total, query.page, query.limit) };
};

export const unlockAccount = async (
  lockoutId: string,
  actorId: string,
  context?: SecurityContext,
) => {
  const removed = await securityRepository.deleteLockoutById(lockoutId);

  if (!removed) {
    throw new AppError("Lockout not found", 404);
  }

  await logSecurityEvent({
    scope: removed.scope,
    event: "account_unlocked",
    email: removed.identifier,
    metadata: {
      unlockedBy: actorId,
      failedAttempts: removed.failedAttempts,
    },
    context,
  });

  return { unlocked: true };
};

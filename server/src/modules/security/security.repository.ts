import type { QueryFilter } from "mongoose";

import LoginLockout, {
  type ILoginLockout,
} from "@/modules/security/security.lockout.model";
import SecurityEvent, {
  type ISecurityEvent,
  type SecurityEventName,
  type SecurityScope,
} from "@/modules/security/security.model";
import type { LockoutPolicy } from "@/modules/security/security.policy";

export interface SecurityEventInput {
  scope: SecurityScope;
  event: SecurityEventName;
  accountId?: string;
  email?: string;
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

export interface SecurityEventFilter {
  scope?: SecurityScope;
  event?: SecurityEventName;
}

const MAX_USER_AGENT_LENGTH = 512;
const MAX_IP_LENGTH = 64;

export const createEvent = async (input: SecurityEventInput) => {
  return await SecurityEvent.create({
    ...input,
    ip: input.ip ? input.ip.slice(0, MAX_IP_LENGTH) : undefined,
    userAgent: input.userAgent
      ? input.userAgent.slice(0, MAX_USER_AGENT_LENGTH)
      : undefined,
  });
};

export const listEvents = async (
  filter: SecurityEventFilter,
  skip: number,
  limit: number,
) => {
  const query: QueryFilter<ISecurityEvent> = {};

  if (filter.scope) query.scope = filter.scope;
  if (filter.event) query.event = filter.event;

  return await SecurityEvent.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
};

export const countEvents = async (filter: SecurityEventFilter) => {
  const query: QueryFilter<ISecurityEvent> = {};

  if (filter.scope) query.scope = filter.scope;
  if (filter.event) query.event = filter.event;

  return await SecurityEvent.countDocuments(query);
};

export const getLockout = async (scope: SecurityScope, identifier: string) => {
  return await LoginLockout.findOne({ scope, identifier });
};

const buildResetStage = (nowDate: Date, windowStart: Date) => ({
  $set: {
    _reset: {
      $or: [
        { $eq: [{ $type: "$firstFailedAt" }, "missing"] },
        { $lt: ["$firstFailedAt", windowStart] },
        {
          $and: [
            { $ne: [{ $ifNull: ["$lockedUntil", null] }, null] },
            { $lte: ["$lockedUntil", nowDate] },
          ],
        },
      ],
    },
  },
});

const buildDerivedStage = (nowDate: Date) => ({
  $set: {
    _prevAttempts: {
      $cond: ["$_reset", 0, { $ifNull: ["$failedAttempts", 0] }],
    },
    _currentlyLocked: {
      $and: [
        { $ne: [{ $ifNull: ["$lockedUntil", null] }, null] },
        { $gt: ["$lockedUntil", nowDate] },
      ],
    },
    _firstFailedAt: {
      $cond: ["$_reset", nowDate, { $ifNull: ["$firstFailedAt", nowDate] }],
    },
  },
});

const buildIncrementStage = (
  nowDate: Date,
  lockUntil: Date,
  maxFailures: number,
  expiresAt: Date,
) => ({
  $set: {
    failedAttempts: { $add: ["$_prevAttempts", 1] },
    firstFailedAt: "$_firstFailedAt",
    lastFailedAt: nowDate,
    lockedUntil: {
      $cond: [
        "$_currentlyLocked",
        "$lockedUntil",
        {
          $cond: [
            { $gte: [{ $add: ["$_prevAttempts", 1] }, maxFailures] },
            lockUntil,
            null,
          ],
        },
      ],
    },
    expiresAt,
  },
});

const CLEANUP_FAILURE_TEMP_FIELDS = {
  $unset: ["_reset", "_prevAttempts", "_currentlyLocked", "_firstFailedAt"],
};

const buildFailurePipeline = (now: number, policy: LockoutPolicy) => {
  const nowDate = new Date(now);
  const windowStart = new Date(now - policy.windowMs);
  const lockUntil = new Date(now + policy.lockDurationMs);
  const expiresAt = new Date(
    now + Math.max(policy.windowMs, policy.lockDurationMs) + 60_000,
  );

  return [
    buildResetStage(nowDate, windowStart),
    buildDerivedStage(nowDate),
    buildIncrementStage(nowDate, lockUntil, policy.maxFailures, expiresAt),
    CLEANUP_FAILURE_TEMP_FIELDS,
  ];
};

/**
 * Atomically increments the failure counter and sets the lock when the policy
 * threshold is reached. The aggregation pipeline evaluates the window/lock
 * reset and the increment in one Mongo write, so concurrent guesses cannot
 * under-count.
 */
export const recordFailure = async (
  scope: SecurityScope,
  identifier: string,
  now: number,
  policy: LockoutPolicy,
): Promise<ILoginLockout> => {
  const runUpdate = () =>
    LoginLockout.findOneAndUpdate(
      { scope, identifier },
      buildFailurePipeline(now, policy),
      { upsert: true, new: true, updatePipeline: true },
    );

  let updated;
  try {
    updated = await runUpdate();
  } catch (error) {
    // Two first-ever failures can race the unique-index upsert; one insert
    // wins and the loser retries as an atomic update against that document.
    const duplicateKey =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000;
    if (!duplicateKey) throw error;
    updated = await runUpdate();
  }

  if (!updated) {
    throw new Error("Failed to record login failure");
  }

  return updated;
};

export const clearLockout = async (
  scope: SecurityScope,
  identifier: string,
) => {
  return await LoginLockout.deleteOne({ scope, identifier });
};

export const listLockouts = async (
  filter: { scope?: SecurityScope; activeOnly: boolean },
  skip: number,
  limit: number,
  now = Date.now(),
) => {
  const query: QueryFilter<ILoginLockout> = {};

  if (filter.scope) query.scope = filter.scope;
  if (filter.activeOnly) {
    query.lockedUntil = { $gt: new Date(now) };
  }

  return await LoginLockout.find(query)
    .sort({ lockedUntil: -1, lastFailedAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
};

export const countLockouts = async (
  filter: { scope?: SecurityScope; activeOnly: boolean },
  now = Date.now(),
) => {
  const query: QueryFilter<ILoginLockout> = {};

  if (filter.scope) query.scope = filter.scope;
  if (filter.activeOnly) {
    query.lockedUntil = { $gt: new Date(now) };
  }

  return await LoginLockout.countDocuments(query);
};

export const deleteLockoutById = async (id: string) => {
  return await LoginLockout.findByIdAndDelete(id);
};

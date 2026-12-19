import { randomUUID } from "node:crypto";
import type { Types } from "mongoose";

import OutboxJob from "@/modules/outbox/outbox.model";
import type { IOutboxJob } from "@/modules/outbox/outbox.model";

export const DEFAULT_MAX_ATTEMPTS = 5;
export const DEFAULT_LOCK_MS = 5 * 60 * 1000;
export const DEFAULT_BACKOFF_BASE_MS = 60 * 1000;
export const DEFAULT_BACKOFF_MAX_MS = 60 * 60 * 1000;
export const MAX_ERROR_LENGTH = 1000;

/**
 * Terminal failures use a far-future nextAttemptAt instead of a separate flag.
 * The claim filter only looks at indices, so terminal rows are never selected
 * while still remaining inspectable in the collection.
 */
export const TERMINAL_NEXT_ATTEMPT_AT = new Date("9999-12-31T23:59:59.999Z");

export type OutboxJobRecord = IOutboxJob & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type ClaimedOutboxJob = OutboxJobRecord & { claimId: string };

export interface FailureContext {
  _id: Types.ObjectId | string;
  claimId?: string | null;
  attempts: number;
  maxAttempts: number;
}

export interface BackoffOptions {
  baseMs?: number;
  maxMs?: number;
}

export interface FailureOptions extends BackoffOptions {
  now?: Date;
  permanent?: boolean;
}

export interface FailurePlan {
  filter: {
    _id: Types.ObjectId | string;
    status: "processing";
    claimId?: string;
  };
  update: {
    $set: {
      status: "failed";
      lastError: string;
      nextAttemptAt: Date;
    };
    $unset: { lockedUntil: 1; claimId: 1 };
  };
  exhausted: boolean;
  permanent: boolean;
  backoffMs: number;
}

export interface MarkFailedResult {
  matched: boolean;
  exhausted: boolean;
}

export const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

export const staleProcessingFilter = (now: Date) => ({
  status: "processing" as const,
  $or: [
    { lockedUntil: { $lte: now } },
    { lockedUntil: null },
    { lockedUntil: { $exists: false } },
  ],
});

/**
 * A job is due when it is pending/failed and its retry time has arrived, or
 * when a worker claimed it and its lease expired without finishing. Jobs that
 * exhausted attempts carry TERMINAL_NEXT_ATTEMPT_AT and never match.
 */
export const dueFilter = (now: Date = new Date()) => ({
  $or: [
    { status: "pending" as const, nextAttemptAt: { $lte: now } },
    { status: "failed" as const, nextAttemptAt: { $lte: now } },
    staleProcessingFilter(now),
  ],
});

export const computeBackoffMs = (
  attempt: number,
  options: BackoffOptions = {},
): number => {
  const baseMs =
    typeof options.baseMs === "number" &&
    Number.isFinite(options.baseMs) &&
    options.baseMs >= 0
      ? options.baseMs
      : DEFAULT_BACKOFF_BASE_MS;
  const maxMs =
    typeof options.maxMs === "number" &&
    Number.isFinite(options.maxMs) &&
    options.maxMs >= 0
      ? options.maxMs
      : DEFAULT_BACKOFF_MAX_MS;
  const safeAttempt =
    Number.isFinite(attempt) && attempt > 1 ? Math.floor(attempt) : 1;

  return Math.min(baseMs * 2 ** (safeAttempt - 1), maxMs);
};

export const computeNextAttemptAt = (
  attempt: number,
  now: Date = new Date(),
  options: BackoffOptions = {},
): Date => new Date(now.getTime() + computeBackoffMs(attempt, options));

const errorMessageOf = (error: unknown): string => {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.length > 0) return error;

  try {
    const serialized = JSON.stringify(error);
    if (serialized && serialized !== "{}") return serialized;
  } catch {
    // Fall through to String() below.
  }

  return String(error) || "Outbox job failed";
};

const normalizePositiveInt = (value: number, fallback: number): number => {
  if (!Number.isFinite(value) || value <= 0) return fallback;

  return Math.floor(value);
};

export const planFailure = (
  job: FailureContext,
  error: unknown,
  options: FailureOptions = {},
): FailurePlan => {
  const now = options.now ?? new Date();
  const maxAttempts = normalizePositiveInt(
    job.maxAttempts,
    DEFAULT_MAX_ATTEMPTS,
  );
  const attempts = normalizePositiveInt(job.attempts, 1);
  const permanent = options.permanent === true;
  const exhausted = permanent || attempts >= maxAttempts;
  const backoffMs = exhausted ? 0 : computeBackoffMs(attempts, options);
  const nextAttemptAt = exhausted
    ? TERMINAL_NEXT_ATTEMPT_AT
    : new Date(now.getTime() + backoffMs);
  const lastError = errorMessageOf(error).slice(0, MAX_ERROR_LENGTH);
  const filter: FailurePlan["filter"] = {
    _id: job._id,
    status: "processing",
    ...(job.claimId ? { claimId: job.claimId } : {}),
  };

  return {
    filter,
    update: {
      $set: { status: "failed", lastError, nextAttemptAt },
      $unset: { lockedUntil: 1, claimId: 1 },
    },
    exhausted,
    permanent,
    backoffMs,
  };
};

export const claimNextDue = async (
  now: Date = new Date(),
  options: { lockMs?: number } = {},
): Promise<ClaimedOutboxJob | null> => {
  const lockMs =
    typeof options.lockMs === "number" &&
    Number.isFinite(options.lockMs) &&
    options.lockMs > 0
      ? Math.floor(options.lockMs)
      : DEFAULT_LOCK_MS;
  const claimId = randomUUID();
  const lockedUntil = new Date(now.getTime() + lockMs);

  const job = await OutboxJob.findOneAndUpdate(
    dueFilter(now),
    {
      $set: { status: "processing", lockedUntil, claimId },
      $inc: { attempts: 1 },
      $unset: { lastError: 1 },
    },
    {
      sort: { nextAttemptAt: 1, createdAt: 1 },
      returnDocument: "after",
    },
  ).lean<OutboxJobRecord | null>();

  if (!job) return null;

  return { ...job, claimId };
};

export const markDone = async (
  jobId: Types.ObjectId | string,
  claimId: string,
): Promise<boolean> => {
  const result = await OutboxJob.updateOne(
    { _id: jobId, status: "processing", claimId },
    {
      $set: { status: "done" },
      $unset: { lockedUntil: 1, claimId: 1, lastError: 1 },
    },
  );

  return result.matchedCount > 0;
};

export const markFailed = async (
  job: FailureContext,
  error: unknown,
  options: FailureOptions = {},
): Promise<MarkFailedResult> => {
  const plan = planFailure(job, error, options);
  const result = await OutboxJob.updateOne(plan.filter, plan.update);

  return {
    matched: result.matchedCount > 0,
    exhausted: plan.exhausted,
  };
};

/** Returns a processing job to the queue without burning a retry attempt. */
export const releaseClaim = async (
  jobId: Types.ObjectId | string,
  claimId: string,
  now: Date = new Date(),
): Promise<boolean> => {
  const result = await OutboxJob.updateOne(
    {
      _id: jobId,
      status: "processing",
      claimId,
      attempts: { $gte: 1 },
    },
    {
      $set: { status: "pending", nextAttemptAt: now },
      $inc: { attempts: -1 },
      $unset: { lockedUntil: 1, claimId: 1, lastError: 1 },
    },
  );

  return result.matchedCount > 0;
};

/** Recovers abandoned processing locks without consuming an attempt. */
export const recoverStaleJobs = async (
  now: Date = new Date(),
): Promise<number> => {
  const result = await OutboxJob.updateMany(staleProcessingFilter(now), [
    {
      $set: {
        status: "pending",
        nextAttemptAt: now,
        attempts: { $max: [0, { $subtract: ["$attempts", 1] }] },
      },
    },
    { $unset: ["lockedUntil", "claimId", "lastError"] },
  ]);

  return result.modifiedCount;
};

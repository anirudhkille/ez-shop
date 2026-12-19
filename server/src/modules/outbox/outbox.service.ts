import { logger } from "@/config/logger";
import OutboxJob from "@/modules/outbox/outbox.model";
import {
  DEFAULT_MAX_ATTEMPTS,
  isDuplicateKeyError,
  type ClaimedOutboxJob,
  type FailureOptions,
  type MarkFailedResult,
} from "@/modules/outbox/outbox.repository";
import * as outboxRepository from "@/modules/outbox/outbox.repository";
import { registerDefaultOutboxHandlers } from "@/modules/outbox/outbox.handlers";
import type { OutboxHandler } from "@/modules/outbox/outbox.registry";
import { getOutboxHandler } from "@/modules/outbox/outbox.registry";

export interface EnqueueOutboxOptions {
  idempotencyKey?: string;
  maxAttempts?: number;
}

export interface OutboxDrainStore {
  claimNextDue(
    now?: Date,
  ): Promise<ClaimedOutboxJob | null> | ClaimedOutboxJob | null;
  markDone(
    jobId: ClaimedOutboxJob["_id"],
    claimId: string,
  ): Promise<boolean> | boolean;
  markFailed(
    job: ClaimedOutboxJob,
    error: unknown,
    options?: FailureOptions,
  ): Promise<MarkFailedResult> | MarkFailedResult;
}

export interface DrainOutboxOptions {
  limit?: number;
  now?: () => Date;
  store?: OutboxDrainStore;
}

export interface DrainOutboxSummary {
  claimed: number;
  processed: number;
  failed: number;
  retried: number;
  skipped: number;
  limit: number;
  durationMs: number;
}

const normalizeMaxAttempts = (value: number | undefined): number => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) {
    return DEFAULT_MAX_ATTEMPTS;
  }

  return Math.floor(value);
};

const normalizeLimit = (value: number | undefined): number => {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return value === undefined ? 20 : 0;
  }

  return Math.min(Math.floor(value), 1000);
};

const resolveIdempotencyKey = (
  value: string | undefined,
): string | undefined => {
  if (!value) return undefined;

  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : undefined;
};

const findExistingIdempotentJob = async (idempotencyKey?: string) => {
  if (!idempotencyKey) return null;

  return await OutboxJob.findOne({ idempotencyKey });
};

export const enqueueOutbox = async (
  type: string,
  payload: unknown,
  options: EnqueueOutboxOptions = {},
) => {
  const normalizedType = type.trim();

  if (!normalizedType) {
    throw new Error("Outbox job type must be a non-empty string");
  }

  const idempotencyKey = resolveIdempotencyKey(options.idempotencyKey);

  try {
    return await OutboxJob.create({
      type: normalizedType,
      payload: payload ?? {},
      status: "pending",
      attempts: 0,
      maxAttempts: normalizeMaxAttempts(options.maxAttempts),
      nextAttemptAt: new Date(),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const existing = await findExistingIdempotentJob(idempotencyKey);

      if (existing) return existing;
    }

    throw error;
  }
};

const errorLogFields = (error: unknown) => ({
  err: error instanceof Error ? error.message : String(error),
});

interface RecordFailureInput {
  store: OutboxDrainStore;
  job: ClaimedOutboxJob;
  error: unknown;
  options: FailureOptions;
  summary: DrainOutboxSummary;
}

const recordFailure = async ({
  store,
  job,
  error,
  options,
  summary,
}: RecordFailureInput): Promise<void> => {
  try {
    const result = await store.markFailed(job, error, options);

    if (!result.matched) summary.skipped += 1;
    else if (result.exhausted) summary.failed += 1;
    else summary.retried += 1;
  } catch (markError) {
    logger.error(
      {
        ...errorLogFields(markError),
        jobId: String(job._id),
        jobType: job.type,
      },
      "Failed to record outbox job failure",
    );
    summary.skipped += 1;
  }
};

const handleMissingHandler = async (
  store: OutboxDrainStore,
  job: ClaimedOutboxJob,
  now: () => Date,
  summary: DrainOutboxSummary,
): Promise<void> => {
  logger.warn(
    { jobId: String(job._id), jobType: job.type },
    "Outbox job has no registered handler",
  );
  const error = new Error(
    `No outbox handler registered for job type "${job.type}"`,
  );

  await recordFailure({
    store,
    job,
    error,
    options: { now: now(), permanent: true },
    summary,
  });
};

const processClaimedJob = async (
  store: OutboxDrainStore,
  job: ClaimedOutboxJob,
  now: () => Date,
  summary: DrainOutboxSummary,
): Promise<void> => {
  const handler: OutboxHandler | undefined = getOutboxHandler(job.type);

  if (!handler) {
    await handleMissingHandler(store, job, now, summary);
    return;
  }

  try {
    await handler(job.payload, {
      id: String(job._id),
      type: job.type,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      idempotencyKey: job.idempotencyKey,
    });

    const marked = await store.markDone(job._id, job.claimId);

    if (marked) summary.processed += 1;
    else summary.skipped += 1;
  } catch (error) {
    logger.error(
      {
        ...errorLogFields(error),
        jobId: String(job._id),
        jobType: job.type,
        attempts: job.attempts,
      },
      "Outbox job failed",
    );
    await recordFailure({
      store,
      job,
      error,
      options: { now: now() },
      summary,
    });
  }
};

export const drainOutbox = async (
  options: DrainOutboxOptions = {},
): Promise<DrainOutboxSummary> => {
  const limit = normalizeLimit(options.limit);
  const now = options.now ?? (() => new Date());
  const store = options.store ?? outboxRepository;
  const startedAt = Date.now();
  const summary: DrainOutboxSummary = {
    claimed: 0,
    processed: 0,
    failed: 0,
    retried: 0,
    skipped: 0,
    limit,
    durationMs: 0,
  };

  for (let index = 0; index < limit; index += 1) {
    const job = await store.claimNextDue(now());

    if (!job) break;

    summary.claimed += 1;
    await processClaimedJob(store, job, now, summary);
  }

  summary.durationMs = Date.now() - startedAt;

  return summary;
};

// Wire the small default registry (currently maintenance.noop) on import.
// Feature modules register additional handlers with registerOutboxHandler().
registerDefaultOutboxHandlers();

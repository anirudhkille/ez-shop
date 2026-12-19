import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Types } from "mongoose";

import OutboxJob from "./outbox.model.js";
import {
  computeBackoffMs,
  computeNextAttemptAt,
  dueFilter,
  isDuplicateKeyError,
  planFailure,
  staleProcessingFilter,
  TERMINAL_NEXT_ATTEMPT_AT,
  type ClaimedOutboxJob,
} from "./outbox.repository.js";

const jobId = "000000000000000000000001" as unknown as Types.ObjectId;

const claimedJob = (
  overrides: Partial<ClaimedOutboxJob> = {},
): ClaimedOutboxJob =>
  ({
    _id: jobId,
    type: "test.job",
    payload: {},
    status: "processing",
    attempts: 1,
    maxAttempts: 5,
    nextAttemptAt: new Date("2026-01-01T00:00:00.000Z"),
    claimId: "claim-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  }) as ClaimedOutboxJob;

describe("outbox due/claim filters", () => {
  it("claims due pending, due failed and stale processing jobs", () => {
    const now = new Date("2026-01-01T00:05:00.000Z");

    assert.deepEqual(dueFilter(now), {
      $or: [
        { status: "pending", nextAttemptAt: { $lte: now } },
        { status: "failed", nextAttemptAt: { $lte: now } },
        {
          status: "processing",
          $or: [
            { lockedUntil: { $lte: now } },
            { lockedUntil: null },
            { lockedUntil: { $exists: false } },
          ],
        },
      ],
    });
  });

  it("treats expired, null and missing processing locks as stale", () => {
    const now = new Date("2026-01-01T00:05:00.000Z");

    assert.deepEqual(staleProcessingFilter(now), {
      status: "processing",
      $or: [
        { lockedUntil: { $lte: now } },
        { lockedUntil: null },
        { lockedUntil: { $exists: false } },
      ],
    });
  });
});

describe("outbox exponential backoff", () => {
  it("doubles the delay per attempt", () => {
    const options = { baseMs: 1000, maxMs: 10_000 };

    assert.equal(computeBackoffMs(1, options), 1000);
    assert.equal(computeBackoffMs(2, options), 2000);
    assert.equal(computeBackoffMs(3, options), 4000);
    assert.equal(computeBackoffMs(4, options), 8000);
  });

  it("caps the delay at maxMs", () => {
    assert.equal(computeBackoffMs(20, { baseMs: 1000, maxMs: 10_000 }), 10_000);
  });

  it("normalizes invalid attempts to the first attempt delay", () => {
    const options = { baseMs: 500, maxMs: 10_000 };

    assert.equal(computeBackoffMs(0, options), 500);
    assert.equal(computeBackoffMs(-3, options), 500);
    assert.equal(computeBackoffMs(Number.NaN, options), 500);
  });

  it("computes nextAttemptAt from the supplied clock", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");

    assert.equal(
      computeNextAttemptAt(3, now, {
        baseMs: 1000,
        maxMs: 10_000,
      }).toISOString(),
      "2026-01-01T00:00:04.000Z",
    );
  });
});

describe("planFailure", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");

  it("schedules a retry with exponential backoff and clears the lock", () => {
    const plan = planFailure(claimedJob({ attempts: 1 }), new Error("boom"), {
      now,
      baseMs: 1000,
      maxMs: 10_000,
    });

    assert.equal(plan.exhausted, false);
    assert.equal(plan.permanent, false);
    assert.equal(plan.backoffMs, 1000);
    assert.deepEqual(plan.filter, {
      _id: jobId,
      status: "processing",
      claimId: "claim-1",
    });
    assert.equal(plan.update.$set.status, "failed");
    assert.equal(plan.update.$set.lastError, "boom");
    assert.equal(
      plan.update.$set.nextAttemptAt.toISOString(),
      "2026-01-01T00:00:01.000Z",
    );
    assert.equal(plan.update.$unset.lockedUntil, 1);
    assert.equal(plan.update.$unset.claimId, 1);
  });

  it("uses the attempt count for the backoff delay", () => {
    const plan = planFailure(claimedJob({ attempts: 3 }), "nope", {
      now,
      baseMs: 1000,
      maxMs: 10_000,
    });

    assert.equal(plan.backoffMs, 4000);
    assert.equal(
      plan.update.$set.nextAttemptAt.toISOString(),
      "2026-01-01T00:00:04.000Z",
    );
  });

  it("marks exhausted jobs with a terminal nextAttemptAt", () => {
    const plan = planFailure(
      claimedJob({ attempts: 5, maxAttempts: 5 }),
      new Error("still failing"),
      { now, baseMs: 1000 },
    );

    assert.equal(plan.exhausted, true);
    assert.equal(plan.backoffMs, 0);
    assert.equal(plan.update.$set.nextAttemptAt, TERMINAL_NEXT_ATTEMPT_AT);
  });

  it("marks permanent failures immediately terminal", () => {
    const plan = planFailure(claimedJob({ attempts: 1 }), new Error("bad"), {
      now,
      permanent: true,
    });

    assert.equal(plan.exhausted, true);
    assert.equal(plan.permanent, true);
    assert.equal(plan.update.$set.nextAttemptAt, TERMINAL_NEXT_ATTEMPT_AT);
  });

  it("truncates long error messages", () => {
    const plan = planFailure(claimedJob(), new Error("x".repeat(1500)), {
      now,
    });

    assert.equal(plan.update.$set.lastError.length, 1000);
  });
});

describe("isDuplicateKeyError", () => {
  it("detects Mongo duplicate key errors", () => {
    assert.equal(isDuplicateKeyError({ code: 11000 }), true);
    assert.equal(isDuplicateKeyError({ code: 11001 }), false);
    assert.equal(isDuplicateKeyError(null), false);
  });
});

describe("OutboxJob model", () => {
  it("declares the due-claim and idempotency indexes", () => {
    const indexes = OutboxJob.schema.indexes();
    const dueIndex = indexes.find(
      ([fields]) =>
        fields.status === 1 &&
        fields.nextAttemptAt === 1 &&
        fields.lockedUntil === 1,
    );
    const idempotencyIndex = indexes.find(
      ([fields, options]) =>
        fields.idempotencyKey === 1 && options.unique === true,
    );

    assert.ok(dueIndex);
    assert.ok(idempotencyIndex);
    assert.equal(idempotencyIndex?.[1].sparse, true);
  });
});

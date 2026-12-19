import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Types } from "mongoose";

import {
  clearOutboxHandlers,
  registerOutboxHandler,
} from "./outbox.registry.js";
import type { ClaimedOutboxJob } from "./outbox.repository.js";
import { drainOutbox, type OutboxDrainStore } from "./outbox.service.js";

const jobId = "000000000000000000000001" as unknown as Types.ObjectId;

const makeJob = (overrides: Partial<ClaimedOutboxJob> = {}): ClaimedOutboxJob =>
  ({
    _id: jobId,
    type: "test.job",
    payload: { id: 1 },
    status: "processing",
    attempts: 1,
    maxAttempts: 5,
    nextAttemptAt: new Date("2026-01-01T00:00:00.000Z"),
    claimId: "claim-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  }) as ClaimedOutboxJob;

const createFakeStore = (jobs: ClaimedOutboxJob[]) => {
  let cursor = 0;
  const done: { id: string; claimId: string }[] = [];
  const failed: {
    id: string;
    error: unknown;
    options: unknown;
  }[] = [];
  let markDoneResult = true;
  let failMarkFailed = false;

  const store: OutboxDrainStore = {
    claimNextDue: () => jobs[cursor++] ?? null,
    markDone: (id, claimId) => {
      done.push({ id: String(id), claimId });
      return markDoneResult;
    },
    markFailed: (job, error, options) => {
      if (failMarkFailed) throw new Error("mark failed exploded");

      failed.push({ id: String(job._id), error, options });
      const exhausted =
        options?.permanent === true || job.attempts >= job.maxAttempts || false;

      return { matched: true, exhausted };
    },
  };

  return {
    store,
    done,
    failed,
    setMarkDoneResult: (value: boolean) => {
      markDoneResult = value;
    },
    setFailMarkFailed: (value: boolean) => {
      failMarkFailed = value;
    },
  };
};

describe("drainOutbox", () => {
  it("processes claimed jobs and marks them done", async () => {
    const jobs = [makeJob(), makeJob({ _id: "job-2" as never })];
    const { store, done } = createFakeStore(jobs);
    const seen: string[] = [];
    const unregister = registerOutboxHandler("test.job", (_payload, ctx) => {
      seen.push(ctx.id);
    });

    try {
      const summary = await drainOutbox({ store });

      assert.equal(summary.claimed, 2);
      assert.equal(summary.processed, 2);
      assert.equal(summary.failed, 0);
      assert.equal(summary.retried, 0);
      assert.equal(summary.skipped, 0);
      assert.equal(seen.length, 2);
      assert.equal(done.length, 2);
      assert.equal(done[0]?.claimId, "claim-1");
    } finally {
      unregister();
    }
  });

  it("respects the limit", async () => {
    const { store, done } = createFakeStore([
      makeJob(),
      makeJob({ _id: "job-2" as never }),
      makeJob({ _id: "job-3" as never }),
    ]);
    const unregister = registerOutboxHandler("test.job", () => {});

    try {
      const summary = await drainOutbox({ store, limit: 2 });

      assert.equal(summary.claimed, 2);
      assert.equal(summary.processed, 2);
      assert.equal(done.length, 2);
    } finally {
      unregister();
    }
  });

  it("retries a failing job with backoff without throwing", async () => {
    const job = makeJob({ attempts: 1, maxAttempts: 5 });
    const { store, failed } = createFakeStore([job]);
    const unregister = registerOutboxHandler("test.job", () => {
      throw new Error("temporary failure");
    });

    try {
      const summary = await drainOutbox({ store });

      assert.equal(summary.claimed, 1);
      assert.equal(summary.processed, 0);
      assert.equal(summary.retried, 1);
      assert.equal(summary.failed, 0);
      assert.equal(failed.length, 1);

      const failedJob = failed[0];
      assert.ok(failedJob);

      assert.equal(
        (failedJob.options as { now?: unknown }).now instanceof Date,
        true,
      );
      assert.equal(
        (failedJob.options as { permanent?: boolean }).permanent,
        undefined,
      );
    } finally {
      unregister();
    }
  });

  it("counts exhausted failures as failed", async () => {
    const job = makeJob({ attempts: 5, maxAttempts: 5 });
    const { store } = createFakeStore([job]);
    const unregister = registerOutboxHandler("test.job", () => {
      throw new Error("permanent failure");
    });

    try {
      const summary = await drainOutbox({ store });

      assert.equal(summary.failed, 1);
      assert.equal(summary.retried, 0);
    } finally {
      unregister();
    }
  });

  it("permanently fails jobs with no registered handler", async () => {
    const job = makeJob({ type: "missing.handler" });
    const { store, failed } = createFakeStore([job]);

    const summary = await drainOutbox({ store });

    assert.equal(summary.failed, 1);
    assert.equal(summary.retried, 0);
    assert.equal(failed.length, 1);

    const failedJob = failed[0];
    assert.ok(failedJob);

    assert.equal(
      (failedJob.error as Error).message.includes("No outbox handler"),
      true,
    );
    assert.equal(
      (failedJob.options as { permanent?: boolean }).permanent,
      true,
    );
  });

  it("does not throw when recording the failure also fails", async () => {
    const job = makeJob();
    const { store, setFailMarkFailed } = createFakeStore([job]);
    setFailMarkFailed(true);
    const unregister = registerOutboxHandler("test.job", () => {
      throw new Error("handler failure");
    });

    try {
      const summary = await drainOutbox({ store });

      assert.equal(summary.claimed, 1);
      assert.equal(summary.skipped, 1);
      assert.equal(summary.failed, 0);
      assert.equal(summary.retried, 0);
    } finally {
      unregister();
    }
  });

  it("counts a lost claim as skipped", async () => {
    const { store, setMarkDoneResult } = createFakeStore([makeJob()]);
    setMarkDoneResult(false);
    const unregister = registerOutboxHandler("test.job", () => {});

    try {
      const summary = await drainOutbox({ store });

      assert.equal(summary.claimed, 1);
      assert.equal(summary.processed, 0);
      assert.equal(summary.skipped, 1);
    } finally {
      unregister();
    }
  });

  it("processes the built-in maintenance.noop job", async () => {
    const { store, done } = createFakeStore([
      makeJob({ type: "maintenance.noop", payload: {} }),
    ]);

    const summary = await drainOutbox({ store });

    assert.equal(summary.processed, 1);
    assert.equal(done.length, 1);
  });

  it("rejects enqueue with a blank type", async () => {
    const { enqueueOutbox } = await import("./outbox.service.js");

    await assert.rejects(enqueueOutbox("   ", {}), /non-empty string/);
  });
});

describe("outbox registry", () => {
  it("registers and clears handlers", () => {
    clearOutboxHandlers();

    const unregister = registerOutboxHandler("custom.job", () => {});
    assert.equal(typeof unregister, "function");
    unregister();
    clearOutboxHandlers();
  });
});

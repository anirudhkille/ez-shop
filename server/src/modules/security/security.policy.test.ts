import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_LOCKOUT_POLICIES,
  evaluateLockout,
  isAccountActive,
  nextFailureState,
  normalizeLoginIdentifier,
  type LockoutPolicy,
  type LockoutState,
} from "./security.policy.js";

const policy: LockoutPolicy = {
  maxFailures: 3,
  windowMs: 15 * 60 * 1000,
  lockDurationMs: 30 * 60 * 1000,
};

describe("lockout policy", () => {
  it("uses stricter thresholds for admin accounts", () => {
    assert.equal(DEFAULT_LOCKOUT_POLICIES.admin.maxFailures, 3);
    assert.equal(DEFAULT_LOCKOUT_POLICIES.user.maxFailures, 5);
    assert.ok(
      DEFAULT_LOCKOUT_POLICIES.admin.lockDurationMs >
        DEFAULT_LOCKOUT_POLICIES.user.lockDurationMs,
    );
  });

  it("normalizes login identifiers for consistent counters", () => {
    assert.equal(
      normalizeLoginIdentifier("  Admin@Example.COM "),
      "admin@example.com",
    );
  });

  it("evaluates an active and an expired lock", () => {
    const now = 1_000_000;

    assert.deepEqual(evaluateLockout(null, now), {
      locked: false,
      retryAfterMs: 0,
      lockedUntil: null,
    });

    const active = evaluateLockout({ lockedUntil: new Date(now + 5_000) }, now);
    assert.equal(active.locked, true);
    assert.equal(active.retryAfterMs, 5_000);

    const expired = evaluateLockout({ lockedUntil: new Date(now - 1) }, now);
    assert.equal(expired.locked, false);
  });

  it("locks exactly on the Nth failure inside the window", () => {
    const now = 5_000_000;
    let state: LockoutState | null = null;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const next = nextFailureState(state, now + attempt, policy);
      assert.equal(next.failedAttempts, attempt);
      assert.equal(next.lockedNow, false);
      assert.equal(next.newlyLocked, false);
      assert.equal(next.lockedUntil, null);
      state = next;
    }

    const locked = nextFailureState(state, now + 3, policy);
    assert.equal(locked.failedAttempts, 3);
    assert.equal(locked.lockedNow, true);
    assert.equal(locked.newlyLocked, true);
    assert.equal(
      locked.lockedUntil?.getTime(),
      now + 3 + policy.lockDurationMs,
    );

    const preserved = nextFailureState(locked, now + 10, policy);
    assert.equal(preserved.newlyLocked, false);
    assert.equal(
      preserved.lockedUntil?.getTime(),
      now + 3 + policy.lockDurationMs,
    );
  });

  it("starts a fresh window after failures age out", () => {
    const now = 10_000_000;
    const stale: LockoutState = {
      failedAttempts: 2,
      firstFailedAt: new Date(now - policy.windowMs - 1),
    };

    const next = nextFailureState(stale, now, policy);
    assert.equal(next.failedAttempts, 1);
    assert.equal(next.firstFailedAt.getTime(), now);
    assert.equal(next.lockedUntil, null);
  });

  it("resets the counter on the first failure after a lock expires", () => {
    const now = 20_000_000;
    const expiredLock: LockoutState = {
      failedAttempts: 3,
      firstFailedAt: new Date(now - 1000),
      lockedUntil: new Date(now - 1),
    };

    const next = nextFailureState(expiredLock, now, policy);
    assert.equal(next.failedAttempts, 1);
    assert.equal(next.lockedNow, false);
    assert.equal(next.lockedUntil, null);
  });

  it("treats missing isActive as active and suspended statuses as inactive", () => {
    assert.equal(isAccountActive(undefined), false);
    assert.equal(isAccountActive({}), true);
    assert.equal(isAccountActive({ isActive: true }), true);
    assert.equal(isAccountActive({ isActive: false }), false);
    assert.equal(isAccountActive({ status: "suspended" }), false);
    assert.equal(isAccountActive({ status: "SUSPENDED" }), false);
    assert.equal(isAccountActive({ status: "active" }), true);
  });
});

export type LoginScope = "user" | "admin";

export interface LockoutPolicy {
  maxFailures: number;
  windowMs: number;
  lockDurationMs: number;
}

export interface LockoutState {
  failedAttempts?: number | null;
  firstFailedAt?: Date | string | null;
  lastFailedAt?: Date | string | null;
  lockedUntil?: Date | string | null;
}

export interface LockoutDecision {
  locked: boolean;
  retryAfterMs: number;
  lockedUntil: Date | null;
}

export interface NextFailureState {
  failedAttempts: number;
  firstFailedAt: Date;
  lastFailedAt: Date;
  lockedUntil: Date | null;
  expiresAt: Date;
  lockedNow: boolean;
  newlyLocked: boolean;
}

export const DEFAULT_LOCKOUT_POLICIES: Record<LoginScope, LockoutPolicy> = {
  user: {
    maxFailures: 5,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 15 * 60 * 1000,
  },
  admin: {
    maxFailures: 3,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 30 * 60 * 1000,
  },
};

export const normalizeLoginIdentifier = (identifier: string) =>
  identifier.trim().toLowerCase();

const toMs = (value: Date | string | null | undefined): number | null => {
  if (value === null || value === undefined) return null;
  const time =
    value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
};

export const evaluateLockout = (
  state: LockoutState | null | undefined,
  now: number,
): LockoutDecision => {
  const lockedUntilMs = toMs(state?.lockedUntil);

  if (lockedUntilMs !== null && lockedUntilMs > now) {
    return {
      locked: true,
      retryAfterMs: lockedUntilMs - now,
      lockedUntil: new Date(lockedUntilMs),
    };
  }

  return { locked: false, retryAfterMs: 0, lockedUntil: null };
};

const isFutureLock = (lockedUntilMs: number | null, now: number) =>
  lockedUntilMs !== null && lockedUntilMs > now;

const shouldResetCounter = (
  firstFailedAtMs: number | null,
  lockedUntilMs: number | null,
  now: number,
  policy: LockoutPolicy,
) => {
  const windowExpired =
    firstFailedAtMs === null || firstFailedAtMs < now - policy.windowMs;
  const lockExpired = lockedUntilMs !== null && lockedUntilMs <= now;
  return windowExpired || lockExpired;
};

interface ResolveLockInput {
  currentlyLocked: boolean;
  existingLockMs: number | null;
  reachedThreshold: boolean;
  now: number;
  policy: LockoutPolicy;
}

const resolveLockedUntil = ({
  currentlyLocked,
  existingLockMs,
  reachedThreshold,
  now,
  policy,
}: ResolveLockInput): Date | null => {
  if (currentlyLocked && existingLockMs !== null) {
    return new Date(existingLockMs);
  }
  if (reachedThreshold) {
    return new Date(now + policy.lockDurationMs);
  }
  return null;
};

const previousAttemptsFor = (
  reset: boolean,
  attempts: number | null | undefined,
): number => {
  if (reset) return 0;
  return Math.max(0, attempts ?? 0);
};

const firstFailedAtFor = (
  reset: boolean,
  firstFailedAtMs: number | null,
  now: number,
): Date => new Date(reset ? now : (firstFailedAtMs ?? now));

/**
 * Mirrors the aggregation pipeline used by the Mongo repository. A failure
 * outside the active window (or after a lock expired) starts a fresh counter.
 */
export const nextFailureState = (
  current: LockoutState | null | undefined,
  now: number,
  policy: LockoutPolicy,
): NextFailureState => {
  const firstFailedAtMs = toMs(current?.firstFailedAt);
  const lockedUntilMs = toMs(current?.lockedUntil);

  const currentlyLocked = isFutureLock(lockedUntilMs, now);
  const reset = shouldResetCounter(firstFailedAtMs, lockedUntilMs, now, policy);

  const previousAttempts = previousAttemptsFor(reset, current?.failedAttempts);
  const failedAttempts = previousAttempts + 1;
  const reachedThreshold = failedAttempts >= policy.maxFailures;

  const lockedUntil = resolveLockedUntil({
    currentlyLocked,
    existingLockMs: lockedUntilMs,
    reachedThreshold,
    now,
    policy,
  });

  return {
    failedAttempts,
    firstFailedAt: firstFailedAtFor(reset, firstFailedAtMs, now),
    lastFailedAt: new Date(now),
    lockedUntil,
    expiresAt: new Date(
      now + Math.max(policy.windowMs, policy.lockDurationMs) + 60_000,
    ),
    lockedNow: isFutureLock(lockedUntil?.getTime() ?? null, now),
    newlyLocked: !currentlyLocked && reachedThreshold,
  };
};

interface AccountStatusLike {
  isActive?: boolean | null;
  status?: string | null;
}

const INACTIVE_STATUSES = new Set([
  "inactive",
  "suspended",
  "disabled",
  "banned",
]);

export const isAccountActive = (
  account: AccountStatusLike | null | undefined,
) => {
  if (!account) return false;
  if (account.isActive === false) return false;
  if (
    typeof account.status === "string" &&
    INACTIVE_STATUSES.has(account.status.toLowerCase())
  ) {
    return false;
  }
  return true;
};

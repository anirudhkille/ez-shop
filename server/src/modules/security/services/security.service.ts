import { env } from "@/config/env.config";
import { logger } from "@/config/logger";
import { AppError } from "@/utils/app-error";
import * as securityRepository from "@/modules/security/security.repository";
import {
  evaluateLockout,
  normalizeLoginIdentifier,
  type LoginScope,
  type LockoutPolicy,
} from "@/modules/security/security.policy";
import {
  SECURITY_EVENT_NAMES,
  type SecurityEventName,
  type SecurityScope,
} from "@/modules/security/security.model";

export interface SecurityContext {
  ip?: string;
  userAgent?: string;
}

export interface SecurityEventInput {
  scope: SecurityScope;
  event: SecurityEventName;
  accountId?: string;
  email?: string;
  metadata?: Record<string, unknown>;
  context?: SecurityContext;
}

interface LoginFailureDetails {
  accountId?: string;
  email?: string;
}

interface LoggedLoginFailure {
  scope: LoginScope;
  identifier: string;
  context?: SecurityContext;
  details: LoginFailureDetails;
  metadata?: Record<string, unknown>;
}

interface RecordedFailureInput {
  scope: LoginScope;
  normalized: string;
  context?: SecurityContext;
  details: LoginFailureDetails;
  record: Awaited<ReturnType<typeof securityRepository.recordFailure>>;
  now: number;
}

const isSecurityEventName = (value: string): value is SecurityEventName =>
  (SECURITY_EVENT_NAMES as readonly string[]).includes(value);

export const requestSecurityContext = (req: {
  ip?: string;
  headers?: Record<string, unknown>;
  get?: (name: string) => string | undefined;
}): SecurityContext => {
  const getHeader = (name: string): string | undefined => {
    if (typeof req.get === "function") return req.get(name);
    const value = req.headers?.[name.toLowerCase()];
    return typeof value === "string" ? value : undefined;
  };

  return {
    ip: req.ip,
    userAgent: getHeader("user-agent"),
  };
};

const lockoutEnabled = () => env.LOGIN_LOCKOUT_ENABLED;

export const getLockoutPolicy = (scope: LoginScope): LockoutPolicy => {
  const windowMs = env.LOGIN_FAILURE_WINDOW_MINUTES * 60 * 1000;
  const base: LockoutPolicy =
    scope === "admin"
      ? {
          maxFailures: env.ADMIN_LOGIN_MAX_FAILURES,
          windowMs,
          lockDurationMs: env.ADMIN_LOGIN_LOCK_MINUTES * 60 * 1000,
        }
      : {
          maxFailures: env.USER_LOGIN_MAX_FAILURES,
          windowMs,
          lockDurationMs: env.USER_LOGIN_LOCK_MINUTES * 60 * 1000,
        };

  // Test suites intentionally exercise invalid logins repeatedly against the
  // same seeded account. Keep lockout active but make it hard to trip there.
  if (env.NODE_ENV === "test") {
    return {
      ...base,
      maxFailures: Math.max(base.maxFailures, 50),
      lockDurationMs: Math.min(base.lockDurationMs, 60_000),
    };
  }

  return base;
};

export const logSecurityEvent = async (input: SecurityEventInput) => {
  try {
    await securityRepository.createEvent({
      scope: input.scope,
      event: input.event,
      accountId: input.accountId,
      email: input.email,
      ip: input.context?.ip,
      userAgent: input.context?.userAgent,
      metadata: input.metadata,
    });
  } catch (error) {
    // Audit persistence must never turn a completed auth action into a 500.
    logger.error(
      { error, scope: input.scope, event: input.event },
      "Failed to persist security event",
    );
  }
};

export const assertLoginAllowed = async (
  scope: LoginScope,
  identifier: string,
  context?: SecurityContext,
) => {
  if (!lockoutEnabled()) return;

  const normalized = normalizeLoginIdentifier(identifier);
  const record = await securityRepository.getLockout(scope, normalized);
  const decision = evaluateLockout(record, Date.now());

  if (!decision.locked) return;

  await logSecurityEvent({
    scope,
    event: "login_blocked",
    accountId: record ? String(record._id) : undefined,
    email: normalized,
    metadata: {
      lockedUntil: decision.lockedUntil?.toISOString(),
      retryAfterMs: decision.retryAfterMs,
    },
    context,
  });

  throw new AppError(
    "Too many failed login attempts. Please try again later.",
    429,
    "ACCOUNT_LOCKED",
  );
};

export interface RecordedLoginFailure {
  failedAttempts: number;
  locked: boolean;
  lockedUntil: Date | null;
}

const NO_FAILURE_RECORD: RecordedLoginFailure = {
  failedAttempts: 0,
  locked: false,
  lockedUntil: null,
};

const logLoginFailure = async ({
  scope,
  identifier,
  context,
  details,
  metadata,
}: LoggedLoginFailure) => {
  await logSecurityEvent({
    scope,
    event: "login_failure",
    accountId: details.accountId,
    email: details.email ?? identifier,
    metadata,
    context,
  });
};

const handleRecordedFailure = async ({
  scope,
  normalized,
  context,
  details,
  record,
  now,
}: RecordedFailureInput): Promise<RecordedLoginFailure> => {
  const lockedUntil =
    record.lockedUntil && record.lockedUntil.getTime() > now
      ? record.lockedUntil
      : null;
  const locked = lockedUntil !== null;

  await logLoginFailure({
    scope,
    identifier: normalized,
    context,
    details,
    metadata: { failedAttempts: record.failedAttempts, locked },
  });

  if (locked) {
    await logSecurityEvent({
      scope,
      event: "account_locked",
      accountId: details.accountId,
      email: details.email ?? normalized,
      metadata: {
        failedAttempts: record.failedAttempts,
        lockedUntil: lockedUntil.toISOString(),
      },
      context,
    });
  }

  return { failedAttempts: record.failedAttempts, locked, lockedUntil };
};

export const recordLoginFailure = async (
  scope: LoginScope,
  identifier: string,
  context?: SecurityContext,
  details: LoginFailureDetails = {},
): Promise<RecordedLoginFailure> => {
  const normalized = normalizeLoginIdentifier(identifier);

  if (!lockoutEnabled()) {
    await logLoginFailure({ scope, identifier: normalized, context, details });
    return { ...NO_FAILURE_RECORD };
  }

  const now = Date.now();
  try {
    const record = await securityRepository.recordFailure(
      scope,
      normalized,
      now,
      getLockoutPolicy(scope),
    );
    return await handleRecordedFailure({
      scope,
      normalized,
      context,
      details,
      record,
      now,
    });
  } catch (error) {
    // Tracking failures should not make login unavailable if the counter
    // store has a transient error; the app-level IP limiter still applies.
    logger.error(
      { error, scope, identifier: normalized },
      "Failed to record login failure",
    );
    await logLoginFailure({ scope, identifier: normalized, context, details });
    return { ...NO_FAILURE_RECORD };
  }
};

export const clearLoginFailures = async (
  scope: LoginScope,
  identifier: string,
) => {
  try {
    await securityRepository.clearLockout(
      scope,
      normalizeLoginIdentifier(identifier),
    );
  } catch (error) {
    logger.error(
      { error, scope, identifier: normalizeLoginIdentifier(identifier) },
      "Failed to clear login failures",
    );
  }
};

export const isKnownSecurityEventName = isSecurityEventName;

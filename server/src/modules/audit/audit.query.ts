/**
 * Pure helpers shared by the audit service, admin listing and unit tests.
 * Keep this file free of database/model side effects.
 */

export const AUDIT_DEFAULT_PAGE = 1;
export const AUDIT_DEFAULT_LIMIT = 20;
export const AUDIT_MAX_LIMIT = 100;

export const AUDIT_MAX_SUMMARY_LENGTH = 500;
export const AUDIT_MAX_ACTION_LENGTH = 120;
export const AUDIT_MAX_ENTITY_TYPE_LENGTH = 80;
export const AUDIT_MAX_ENTITY_ID_LENGTH = 120;
export const AUDIT_MAX_METADATA_DEPTH = 6;
export const AUDIT_MAX_METADATA_KEYS = 50;
export const AUDIT_MAX_METADATA_ARRAY = 100;
export const AUDIT_MAX_METADATA_STRING = 500;

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const SENSITIVE_KEY_PATTERN =
  /(pass(word|code)?|token|secret|authorization|cookie|api[-_]?key|private[-_]?key|credit[-_]?card|card[-_]?(number|no)|cvv|cvc|ssn|^pan$)/i;

export interface AuditLogFilters {
  action?: string;
  entityType?: string;
  entityId?: string;
  actor?: string;
  from?: string | Date;
  to?: string | Date;
}

export interface AuditPaginationInput {
  page?: number | string;
  limit?: number | string;
}

export interface AuditPagination {
  page: number;
  limit: number;
  skip: number;
}

export type AuditFilter = Record<string, unknown>;

export function isAuditObjectId(value: string): boolean {
  return OBJECT_ID_PATTERN.test(value);
}

function positiveInteger(value: number | string | undefined, fallback: number) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.trunc(parsed);
}

/** Clamp pagination defensively; route validation also rejects invalid limits. */
export function normalizeAuditPagination(
  input: AuditPaginationInput = {},
): AuditPagination {
  const page = positiveInteger(input.page, AUDIT_DEFAULT_PAGE);
  const limit = Math.min(
    positiveInteger(input.limit, AUDIT_DEFAULT_LIMIT),
    AUDIT_MAX_LIMIT,
  );

  return { page, limit, skip: (page - 1) * limit };
}

/** Date-only values cover the whole UTC day, inclusive on both ends. */
export function parseAuditDateBoundary(
  value: string | Date | undefined,
  boundary: "start" | "end",
): Date | undefined {
  if (value === undefined) return undefined;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const candidate = DATE_ONLY_PATTERN.test(trimmed)
    ? `${trimmed}T${boundary === "start" ? "00:00:00.000" : "23:59:59.999"}Z`
    : trimmed;
  const parsed = new Date(candidate);

  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function buildActorClauses(actor: string | undefined): AuditFilter[] {
  const trimmed = actor?.trim();
  if (!trimmed) return [];

  const clauses: AuditFilter[] = [{ "actor.email": trimmed.toLowerCase() }];
  if (isAuditObjectId(trimmed)) {
    clauses.push({ "actor.id": trimmed });
  }
  return clauses;
}

function buildCreatedAtRange(
  fromInput: string | Date | undefined,
  toInput: string | Date | undefined,
): Record<string, Date> | undefined {
  const from = parseAuditDateBoundary(fromInput, "start");
  const to = parseAuditDateBoundary(toInput, "end");
  if (!from && !to) return undefined;

  const range: Record<string, Date> = {};
  if (from) range.$gte = from;
  if (to) range.$lte = to;
  return range;
}

export function buildAuditFilter(filters: AuditLogFilters = {}): AuditFilter {
  const filter: AuditFilter = {};

  const action = filters.action?.trim();
  if (action) filter.action = action;

  const entityType = filters.entityType?.trim();
  if (entityType) filter.entityType = entityType;

  const entityId = filters.entityId?.trim();
  if (entityId) filter.entityId = entityId;

  const actorClauses = buildActorClauses(filters.actor);
  if (actorClauses.length > 0) filter.$or = actorClauses;

  const createdAt = buildCreatedAtRange(filters.from, filters.to);
  if (createdAt) filter.createdAt = createdAt;

  return filter;
}

function sanitizeStringValue(value: string): string {
  return value.length > AUDIT_MAX_METADATA_STRING
    ? `${value.slice(0, AUDIT_MAX_METADATA_STRING)}…`
    : value;
}

function sanitizeScalar(
  value: unknown,
): { handled: true; value: unknown } | { handled: false } {
  if (value === null || typeof value === "boolean") {
    return { handled: true, value };
  }
  if (typeof value === "string") {
    return { handled: true, value: sanitizeStringValue(value) };
  }
  if (typeof value === "number") {
    return { handled: true, value: Number.isFinite(value) ? value : null };
  }
  if (typeof value === "bigint") {
    return { handled: true, value: value.toString() };
  }
  if (value instanceof Date) {
    return {
      handled: true,
      value: Number.isNaN(value.getTime()) ? null : value.toISOString(),
    };
  }
  if (typeof value !== "object") {
    return { handled: true, value: undefined };
  }
  return { handled: false };
}

function sanitizeArrayValue(
  value: unknown[],
  depth: number,
  seen: WeakSet<object>,
): unknown[] {
  return value
    .slice(0, AUDIT_MAX_METADATA_ARRAY)
    .map((item) => sanitizeAuditValue(item, depth + 1, seen))
    .filter((item) => item !== undefined);
}

function sanitizeObjectValue(
  value: object,
  depth: number,
  seen: WeakSet<object>,
): AuditFilter {
  const record = value as Record<string, unknown>;
  const output: AuditFilter = {};

  for (const key of Object.keys(record).slice(0, AUDIT_MAX_METADATA_KEYS)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;

    const sanitized = sanitizeAuditValue(record[key], depth + 1, seen);
    if (sanitized !== undefined) output[key] = sanitized;
  }

  return output;
}

function sanitizeAuditValue(
  value: unknown,
  depth: number,
  seen: WeakSet<object>,
): unknown {
  const scalar = sanitizeScalar(value);
  if (scalar.handled) return scalar.value;

  if (depth >= AUDIT_MAX_METADATA_DEPTH) return "[Truncated]";
  if (typeof value !== "object" || value === null) return undefined;
  if (seen.has(value)) return "[Circular]";

  seen.add(value);
  return Array.isArray(value)
    ? sanitizeArrayValue(value, depth, seen)
    : sanitizeObjectValue(value, depth, seen);
}

/** Keep audit payloads free of credentials and unbounded/circular data. */
export function sanitizeAuditMetadata(
  metadata: unknown,
): Record<string, unknown> {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return {};
  }

  const seen = new WeakSet<object>();
  seen.add(metadata);
  return sanitizeObjectValue(metadata, 0, seen);
}

export function truncateAuditField(value: string, maxLength: number): string {
  const trimmed = value.trim();
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

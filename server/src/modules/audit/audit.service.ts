import { Types, type QueryFilter } from "mongoose";
import type { Request } from "express";

import * as auditRepository from "@/modules/audit/audit.repository";
import type { IAuditActor, IAuditLog } from "@/modules/audit/audit.model";
import {
  AUDIT_MAX_ACTION_LENGTH,
  AUDIT_MAX_ENTITY_ID_LENGTH,
  AUDIT_MAX_ENTITY_TYPE_LENGTH,
  AUDIT_MAX_SUMMARY_LENGTH,
  buildAuditFilter,
  isAuditObjectId,
  normalizeAuditPagination,
  sanitizeAuditMetadata,
  truncateAuditField,
  type AuditLogFilters,
} from "@/modules/audit/audit.query";
import { AppError } from "@/utils/app-error";

export const RECENT_AUDIT_WINDOW_HOURS = 24;
export const RECENT_AUDIT_EVENT_LIMIT = 5;

export interface AuditActorInput {
  id?: unknown;
  _id?: unknown;
  email?: unknown;
  name?: unknown;
}

export interface RecordAuditInput {
  actor?: AuditActorInput | null;
  actorId?: unknown;
  actorEmail?: unknown;
  actorName?: unknown;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
}

export interface AuditRequestContext {
  actor: {
    id?: string;
    email?: string;
    name?: string;
  };
  ip?: string;
  userAgent?: string;
}

export interface AuditLogListQuery extends AuditLogFilters {
  page?: number;
  limit?: number;
}

function cleanString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return truncateAuditField(trimmed, maxLength);
}

function toAuditActorId(value: unknown): Types.ObjectId | undefined {
  if (value === undefined || value === null) return undefined;
  const id = String(value);
  return isAuditObjectId(id) ? new Types.ObjectId(id) : undefined;
}

function resolveActorSources(input: RecordAuditInput) {
  const actor = input.actor ?? {};
  return {
    id: actor.id ?? actor._id ?? input.actorId,
    email: actor.email ?? input.actorEmail,
    name: actor.name ?? input.actorName,
  };
}

function buildActor(input: RecordAuditInput): IAuditActor | undefined {
  const source = resolveActorSources(input);
  const id = toAuditActorId(source.id);
  const email = cleanString(source.email, 254);
  const name = cleanString(source.name, 80);

  const actor: IAuditActor = {};
  if (id) actor.id = id;
  if (email) actor.email = email.toLowerCase();
  if (name) actor.name = name;
  return Object.keys(actor).length > 0 ? actor : undefined;
}

/** Extract the actor/request metadata needed for a safe audit snapshot. */
export function requestAuditContext(req: Request): AuditRequestContext {
  const user = req.user as (Express.User & { name?: string }) | undefined;

  return {
    actor: {
      id: user?._id ? String(user._id) : undefined,
      email: user?.email,
      name: user?.name,
    },
    ip: req.ip,
    userAgent: req.get("user-agent"),
  };
}

/**
 * Append an audit event. Callers should pass only safe, already-expected
 * metadata; secrets and oversized/circular values are stripped defensively.
 */
export async function recordAudit(input: RecordAuditInput) {
  const action = cleanString(input.action, AUDIT_MAX_ACTION_LENGTH);
  const entityType = cleanString(
    input.entityType,
    AUDIT_MAX_ENTITY_TYPE_LENGTH,
  );
  const summary = cleanString(input.summary, AUDIT_MAX_SUMMARY_LENGTH);

  if (!action || !entityType || !summary) {
    throw new AppError(
      "Audit action, entity type and summary are required",
      400,
      "AUDIT_INVALID",
    );
  }

  const entityId = cleanString(input.entityId, AUDIT_MAX_ENTITY_ID_LENGTH);
  const actor = buildActor(input);
  const ip = cleanString(input.ip, 100);
  const userAgent = cleanString(input.userAgent, 500);

  return await auditRepository.create({
    ...(actor ? { actor } : {}),
    action,
    entityType,
    ...(entityId ? { entityId } : {}),
    summary,
    metadata: sanitizeAuditMetadata(input.metadata),
    ...(ip ? { ip } : {}),
    ...(userAgent ? { userAgent } : {}),
  });
}

export async function listAuditLogs(query: AuditLogListQuery = {}) {
  const pagination = normalizeAuditPagination({
    page: query.page,
    limit: query.limit,
  });
  const filter = buildAuditFilter(query) as QueryFilter<IAuditLog>;

  const [items, total] = await Promise.all([
    auditRepository.findMany(filter, pagination.skip, pagination.limit),
    auditRepository.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    },
  };
}

export async function getRecentAudit(now = new Date()) {
  const since = new Date(
    now.getTime() - RECENT_AUDIT_WINDOW_HOURS * 60 * 60 * 1000,
  );

  const sinceFilter = { createdAt: { $gte: since } } as QueryFilter<IAuditLog>;

  const [recentCount, recentEvents] = await Promise.all([
    auditRepository.countDocuments(sinceFilter),
    auditRepository.findRecent(since, RECENT_AUDIT_EVENT_LIMIT),
  ]);

  return {
    windowHours: RECENT_AUDIT_WINDOW_HOURS,
    recentCount,
    recentEvents,
  };
}

import type { IPagination } from "@/types";

export type IAuditActor = {
  id?: string;
  email?: string;
  name?: string;
}

export type IAuditLog = {
  _id: string;
  actor?: IAuditActor;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  createdAt: string;
}

export type AuditLogFilters = {
  action?: string;
  entityType?: string;
  entityId?: string;
  actor?: string;
  from?: string;
  to?: string;
}

export type AuditLogsPayload = {
  success?: boolean;
  message?: string;
  data?: IAuditLog[];
  pagination?: IPagination;
}

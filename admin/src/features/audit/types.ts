import type { IPagination } from "@/types";

export interface IAuditActor {
  id?: string;
  email?: string;
  name?: string;
}

export interface IAuditLog {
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

export interface AuditLogFilters {
  action?: string;
  entityType?: string;
  entityId?: string;
  actor?: string;
  from?: string;
  to?: string;
}

export interface AuditLogsPayload {
  success?: boolean;
  message?: string;
  data?: IAuditLog[];
  pagination?: IPagination;
}

import mongoose, { Schema } from "mongoose";

/** Audit events older than this are eligible for automatic expiry. */
export const AUDIT_RETENTION_DAYS = 180;
export const AUDIT_RETENTION_MS = AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export interface IAuditActor {
  id?: mongoose.Types.ObjectId;
  email?: string;
  name?: string;
}

export interface IAuditLog {
  actor?: IAuditActor;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
  /** TTL marker; retaining the document is decided by retention policy. */
  expiresAt?: Date;
}

const auditActorSchema = new Schema<IAuditActor>(
  {
    id: { type: Schema.Types.ObjectId, ref: "Admin" },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    name: { type: String, trim: true, maxlength: 80 },
  },
  { _id: false },
);

const auditLogSchema = new Schema<IAuditLog>(
  {
    actor: { type: auditActorSchema, default: () => ({}) },
    action: { type: String, required: true, trim: true, maxlength: 120 },
    entityType: { type: String, required: true, trim: true, maxlength: 80 },
    entityId: { type: String, trim: true, maxlength: 120 },
    summary: { type: String, required: true, trim: true, maxlength: 1000 },
    metadata: { type: Schema.Types.Mixed, default: () => ({}) },
    ip: { type: String, trim: true, maxlength: 100 },
    userAgent: { type: String, trim: true, maxlength: 500 },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + AUDIT_RETENTION_MS),
    },
  },
  { timestamps: true },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ "actor.id": 1, createdAt: -1 });
auditLogSchema.index({ "actor.email": 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const AuditLog = mongoose.model<IAuditLog>("AuditLog", auditLogSchema);

export default AuditLog;

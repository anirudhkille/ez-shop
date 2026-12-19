import mongoose, { Schema } from "mongoose";

export const SECURITY_EVENT_NAMES = [
  "login_success",
  "login_failure",
  "login_blocked",
  "account_locked",
  "account_unlocked",
  "password_reset",
  "password_changed",
  "sessions_revoked",
] as const;

export type SecurityEventName = (typeof SECURITY_EVENT_NAMES)[number];

export type SecurityScope = "user" | "admin";

export interface ISecurityEvent {
  scope: SecurityScope;
  event: SecurityEventName;
  accountId?: string;
  email?: string;
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const securityEventSchema = new Schema<ISecurityEvent>(
  {
    scope: {
      type: String,
      enum: ["user", "admin"],
      required: true,
      index: true,
    },
    event: {
      type: String,
      enum: SECURITY_EVENT_NAMES,
      required: true,
      index: true,
    },
    accountId: { type: String },
    email: { type: String },
    ip: { type: String },
    userAgent: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

securityEventSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60 },
);
securityEventSchema.index({ scope: 1, createdAt: -1 });
securityEventSchema.index({ event: 1, createdAt: -1 });

const SecurityEvent = mongoose.model<ISecurityEvent>(
  "SecurityEvent",
  securityEventSchema,
);

export default SecurityEvent;

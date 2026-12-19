import type { Document } from "mongoose";
import mongoose, { Schema } from "mongoose";

import type { SecurityScope } from "@/modules/security/security.model";

export interface ILoginLockout extends Document {
  scope: SecurityScope;
  identifier: string;
  failedAttempts: number;
  firstFailedAt: Date;
  lastFailedAt: Date;
  lockedUntil?: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const loginLockoutSchema = new Schema<ILoginLockout>(
  {
    scope: { type: String, enum: ["user", "admin"], required: true },
    identifier: { type: String, required: true },
    failedAttempts: { type: Number, required: true, default: 0 },
    firstFailedAt: { type: Date, required: true },
    lastFailedAt: { type: Date, required: true },
    lockedUntil: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

loginLockoutSchema.index({ scope: 1, identifier: 1 }, { unique: true });
loginLockoutSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
loginLockoutSchema.index({ lockedUntil: -1 });

const LoginLockout = mongoose.model<ILoginLockout>(
  "LoginLockout",
  loginLockoutSchema,
);

export default LoginLockout;

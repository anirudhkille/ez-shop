import mongoose from "mongoose";

export const OUTBOX_STATUSES = [
  "pending",
  "processing",
  "done",
  "failed",
] as const;

export type OutboxStatus = (typeof OUTBOX_STATUSES)[number];

export interface IOutboxJob {
  type: string;
  payload: unknown;
  status: OutboxStatus;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  lockedUntil?: Date | null;
  lastError?: string | null;
  idempotencyKey?: string;
  /** Internal ownership token so a stale worker cannot overwrite a newer claim. */
  claimId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const outboxJobSchema = new mongoose.Schema<IOutboxJob>(
  {
    type: { type: String, required: true, trim: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: OUTBOX_STATUSES,
      default: "pending",
      required: true,
    },
    attempts: { type: Number, default: 0, min: 0, required: true },
    maxAttempts: { type: Number, default: 5, min: 1, required: true },
    nextAttemptAt: {
      type: Date,
      default: () => new Date(),
      required: true,
    },
    lockedUntil: { type: Date, default: null },
    lastError: { type: String, default: null, maxlength: 1000 },
    idempotencyKey: { type: String },
    claimId: { type: String, default: null },
  },
  { timestamps: true },
);

outboxJobSchema.index(
  { status: 1, nextAttemptAt: 1, lockedUntil: 1 },
  { name: "outbox_due_claim" },
);
outboxJobSchema.index(
  { idempotencyKey: 1 },
  { name: "outbox_idempotency_key", unique: true, sparse: true },
);

const OutboxJob = mongoose.model<IOutboxJob>("OutboxJob", outboxJobSchema);

export default OutboxJob;

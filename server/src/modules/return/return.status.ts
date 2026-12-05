import type { ReturnStatus } from "@/modules/return/return.model";
import { AppError } from "@/utils/app-error";

export type ReturnActor = "customer" | "admin";
export type TransitionResult = "allowed" | "noop" | "invalid";

const ADMIN_TARGETS: Record<ReturnStatus, ReturnStatus[]> = {
  requested: ["approved", "rejected", "cancelled"],
  approved: ["received", "cancelled"],
  received: [],
  rejected: [],
  refunded: [],
  cancelled: [],
};

export const isTerminalStatus = (status: ReturnStatus): boolean =>
  status === "rejected" || status === "refunded" || status === "cancelled";

/** Statuses that keep their returned quantity counted against the order line. */
export const holdsReturnedQuantity = (status: ReturnStatus): boolean =>
  !isTerminalStatus(status);

export const canTransition = (
  from: ReturnStatus,
  to: ReturnStatus,
  actor: ReturnActor,
): TransitionResult => {
  if (from === to) {
    return actor === "admin" && to !== "requested" ? "noop" : "invalid";
  }

  if (actor === "customer") {
    return from === "requested" && to === "cancelled" ? "allowed" : "invalid";
  }

  return ADMIN_TARGETS[from]?.includes(to) ? "allowed" : "invalid";
};

export const assertTransition = (
  from: ReturnStatus,
  to: ReturnStatus,
  actor: ReturnActor,
): TransitionResult => {
  const result = canTransition(from, to, actor);

  if (result === "invalid") {
    throw new AppError(
      `Return cannot move from ${from} to ${to}`,
      409,
      "RETURN_STATE_INVALID",
    );
  }

  return result;
};

export interface TransitionFields {
  approvedAt?: Date;
  rejectedAt?: Date;
  receivedAt?: Date;
  refundedAt?: Date;
  cancelledAt?: Date;
  approvedBy?: string;
  rejectedBy?: string;
  receivedBy?: string;
  cancelledBy?: string;
}

export const transitionFields = (
  to: ReturnStatus,
  actorId?: string,
  now = new Date(),
): TransitionFields => {
  switch (to) {
    case "approved":
      return { approvedAt: now, ...(actorId ? { approvedBy: actorId } : {}) };
    case "rejected":
      return { rejectedAt: now, ...(actorId ? { rejectedBy: actorId } : {}) };
    case "received":
      return { receivedAt: now, ...(actorId ? { receivedBy: actorId } : {}) };
    case "refunded":
      return { refundedAt: now };
    case "cancelled":
      return { cancelledAt: now, ...(actorId ? { cancelledBy: actorId } : {}) };
    default:
      return {};
  }
};

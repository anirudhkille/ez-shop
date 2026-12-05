import type { ReturnReason, ReturnStatus } from "@/modules/return/return.model";

const RETURN_WINDOW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ReturnEligibilityOrder {
  orderStatus?: string | null;
  deliveredAt?: Date | string | null;
  updatedAt?: Date | string | null;
  user?: unknown;
}

type EligibilityFailure =
  "GUEST_RETURN_UNSUPPORTED" | "ORDER_NOT_DELIVERED" | "RETURN_WINDOW_CLOSED";

export interface EligibilityResult {
  eligible: boolean;
  deliveredAt?: Date;
  code?: EligibilityFailure;
}

const toDate = (value: Date | string | null | undefined): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Legacy orders were delivered before `deliveredAt` existed. The fallback keeps
 * the return window usable until the one-off backfill has run.
 */
export const deliveredAtOf = (order: ReturnEligibilityOrder): Date | null =>
  toDate(order.deliveredAt) ?? toDate(order.updatedAt);

const isDeliveredOrder = (order: ReturnEligibilityOrder): boolean =>
  order.orderStatus === "delivered" || Boolean(order.deliveredAt);

export const isWithinReturnWindow = (
  deliveredAt: Date,
  now: Date = new Date(),
): boolean =>
  now.getTime() <= deliveredAt.getTime() + RETURN_WINDOW_DAYS * DAY_MS;

export const checkReturnEligibility = (
  order: ReturnEligibilityOrder,
  now: Date = new Date(),
): EligibilityResult => {
  if (!order.user) {
    return { eligible: false, code: "GUEST_RETURN_UNSUPPORTED" };
  }

  if (!isDeliveredOrder(order)) {
    return { eligible: false, code: "ORDER_NOT_DELIVERED" };
  }

  const deliveredAt = deliveredAtOf(order);

  if (!deliveredAt) {
    return { eligible: false, code: "ORDER_NOT_DELIVERED" };
  }

  if (!isWithinReturnWindow(deliveredAt, now)) {
    return { eligible: false, code: "RETURN_WINDOW_CLOSED" };
  }

  return { eligible: true, deliveredAt };
};

export const idOf = (value: unknown): string => {
  if (value && typeof value === "object") {
    const candidate = value as { _id?: unknown };
    return String(candidate._id ?? "");
  }

  return String(value ?? "");
};

export const isOrderOwner = (
  order: { user?: unknown },
  userId: string,
): boolean => idOf(order.user) === String(userId);

export const isReturnOwner = (returnUser: unknown, userId: string): boolean =>
  idOf(returnUser) === String(userId);

export interface ReturnQuantityLine {
  orderLineId: string;
  quantity: number;
}

export interface ReturnQuantityRecord {
  status?: ReturnStatus;
  items: ReturnQuantityLine[];
}

/** Statuses that no longer reserve the returned quantity. */
const releasesReturnedQuantity = (status?: ReturnStatus): boolean =>
  status === "rejected" || status === "cancelled";

export const returnedQuantityByLine = (
  returns: ReturnQuantityRecord[],
): Map<string, number> => {
  const quantities = new Map<string, number>();

  for (const record of returns) {
    if (releasesReturnedQuantity(record.status)) continue;

    for (const item of record.items ?? []) {
      quantities.set(
        item.orderLineId,
        (quantities.get(item.orderLineId) ?? 0) + item.quantity,
      );
    }
  }

  return quantities;
};

export type QuantityFailure =
  "RETURN_QUANTITY_INVALID" | "RETURN_QUANTITY_EXCEEDED";

export const checkReturnQuantity = (
  orderedQuantity: number,
  alreadyReturned: number,
  requestedQuantity: number,
): QuantityFailure | null => {
  if (
    !Number.isInteger(requestedQuantity) ||
    requestedQuantity < 1 ||
    requestedQuantity > orderedQuantity
  ) {
    return "RETURN_QUANTITY_INVALID";
  }

  if (alreadyReturned + requestedQuantity > orderedQuantity) {
    return "RETURN_QUANTITY_EXCEEDED";
  }

  return null;
};

export const remainingReturnableQuantity = (
  orderedQuantity: number,
  alreadyReturned: number,
): number => Math.max(0, orderedQuantity - alreadyReturned);

/** True when no unit of any order line is left to return. */
export const closesOrder = (
  orderLines: { orderLineId: string; quantity: number }[],
  returned: Map<string, number>,
  currentItems: ReturnQuantityLine[],
): boolean => {
  if (orderLines.length === 0) return false;

  const current = new Map<string, number>();

  for (const item of currentItems) {
    current.set(
      item.orderLineId,
      (current.get(item.orderLineId) ?? 0) + item.quantity,
    );
  }

  return orderLines.every(
    (line) =>
      (returned.get(line.orderLineId) ?? 0) +
        (current.get(line.orderLineId) ?? 0) >=
      line.quantity,
  );
};

export const blocksOrderDeletion = (activeReturnCount: number): boolean =>
  activeReturnCount > 0;

export const isDefectiveOrWrong = (reason: ReturnReason): boolean =>
  reason === "defective" || reason === "wrong_item";

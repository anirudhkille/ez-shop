import { logger } from "@/config/logger";
import * as auditService from "@/modules/audit/audit.service";
import type { AuditRequestContext } from "@/modules/audit/audit.service";
import * as adminOpsRepository from "@/modules/admin-ops/admin-operations.repository";
import type {
  AttentionOrderRecord,
  OrderOperationalCounts,
  ReturnOperationalCounts,
} from "@/modules/admin-ops/admin-operations.repository";
import {
  recordBulkAudit,
  summarizeResults,
  type BulkAuditUpdate,
} from "@/modules/admin-ops/admin-operations.audit";
import {
  STALE_CARD_CUTOFF_MINUTES,
  buildAttentionOrderFilter,
  evaluateOrderStatusTransition,
  getAttentionReasons,
  isOrderStatus,
  type OrderStatus,
} from "@/modules/admin-ops/admin-operations.rules";
import type { BulkOrderStatusBody } from "@/modules/admin-ops/admin-operations.schema";
import type {
  AttentionOrderItem,
  BulkOrderResultItem,
  BulkOrderStatusResult,
} from "@/modules/admin-ops/admin-operations.types";

export interface OperationsOverview {
  generatedAt: string;
  staleCardCutoffMinutes: number;
  orders: OrderOperationalCounts;
  returns: ReturnOperationalCounts;
  audit: Awaited<ReturnType<typeof auditService.getRecentAudit>>;
}

interface BulkCandidate {
  index: number;
  orderId: string;
  previousStatus: OrderStatus;
}

function positiveInteger(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.trunc(parsed);
}

function toIsoDate(value?: Date | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function resolveBuyer(order: AttentionOrderRecord) {
  return {
    name: order.name || order.user?.name || null,
    email: order.email || order.user?.email || null,
    phone: order.phone || order.user?.phone || null,
  };
}

function toAttentionOrder(
  order: AttentionOrderRecord,
  now: Date,
): AttentionOrderItem {
  const reasons = getAttentionReasons(
    {
      stockConflict: order.stockConflict,
      paymentStatus: order.paymentStatus,
      paymentType: order.paymentType,
      createdAt: order.createdAt,
    },
    now,
  );
  const buyer = resolveBuyer(order);

  return {
    _id: String(order._id),
    name: buyer.name,
    email: buyer.email,
    phone: buyer.phone,
    totalAmount: order.totalAmount ?? 0,
    paymentStatus: order.paymentStatus ?? "pending",
    paymentType: order.paymentType ?? null,
    orderStatus: order.orderStatus ?? "processing",
    createdAt: toIsoDate(order.createdAt),
    deliveredAt: toIsoDate(order.deliveredAt),
    stockConflict: Boolean(order.stockConflict),
    flags: {
      stockConflict: Boolean(order.stockConflict),
      failedPayment: order.paymentStatus === "failed",
      stalePendingCard: reasons.includes("stale_pending_card"),
    },
    attentionReasons: reasons,
  };
}

export async function getOverview(
  now = new Date(),
): Promise<OperationsOverview> {
  const [orders, returns, audit] = await Promise.all([
    adminOpsRepository.getOrderOperationalCounts(now),
    adminOpsRepository.countReturns(),
    auditService.getRecentAudit(now),
  ]);

  return {
    generatedAt: now.toISOString(),
    staleCardCutoffMinutes: STALE_CARD_CUTOFF_MINUTES,
    orders,
    returns,
    audit,
  };
}

export async function getAttentionOrders(
  query: { page?: number; limit?: number } = {},
  now = new Date(),
) {
  const page = positiveInteger(query.page, 1);
  const limit = Math.min(positiveInteger(query.limit, 10), 100);
  const skip = (page - 1) * limit;
  const filter = buildAttentionOrderFilter(now);

  const [orders, total] = await Promise.all([
    adminOpsRepository.findAttentionOrders(filter, skip, limit),
    adminOpsRepository.countOrders(filter),
  ]);

  return {
    items: orders.map((order) => toAttentionOrder(order, now)),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

function classifyBulkOrders(
  input: BulkOrderStatusBody,
  snapshotById: Map<string, { orderStatus?: string | null }>,
  results: Array<BulkOrderResultItem | undefined>,
): BulkCandidate[] {
  const candidates: BulkCandidate[] = [];

  input.orderIds.forEach((orderId, index) => {
    const snapshot = snapshotById.get(orderId);

    if (!snapshot) {
      results[index] = {
        orderId,
        outcome: "failed",
        code: "NOT_FOUND",
        reason: "Order not found",
      };
      return;
    }

    const previousStatus = snapshot.orderStatus ?? "processing";
    if (!isOrderStatus(previousStatus)) {
      results[index] = {
        orderId,
        outcome: "skipped",
        previousStatus,
        orderStatus: input.orderStatus,
        code: "INVALID_TRANSITION",
        reason: `Unknown current order status "${previousStatus}"`,
      };
      return;
    }

    const transition = evaluateOrderStatusTransition(
      previousStatus,
      input.orderStatus,
    );

    if (!transition.allowed) {
      results[index] = {
        orderId,
        outcome: "skipped",
        previousStatus,
        orderStatus: input.orderStatus,
        code: transition.code,
        reason: transition.message,
      };
      return;
    }

    candidates.push({ index, orderId, previousStatus });
  });

  return candidates;
}

function buildConflictResult(
  candidate: BulkCandidate,
  targetStatus: OrderStatus,
): BulkOrderResultItem {
  return {
    orderId: candidate.orderId,
    outcome: "failed",
    previousStatus: candidate.previousStatus,
    orderStatus: targetStatus,
    code: "CONFLICT",
    reason: "Order status changed during update; refresh and retry",
  };
}

function buildUpdatedResult(
  candidate: BulkCandidate,
  updated: { deliveredAt?: Date | null },
  targetStatus: OrderStatus,
): BulkOrderResultItem {
  const deliveredAt = toIsoDate(updated.deliveredAt);
  return {
    orderId: candidate.orderId,
    outcome: "updated",
    previousStatus: candidate.previousStatus,
    orderStatus: targetStatus,
    ...(deliveredAt ? { deliveredAt } : {}),
  };
}

async function applyBulkUpdates(
  candidates: BulkCandidate[],
  results: Array<BulkOrderResultItem | undefined>,
  input: BulkOrderStatusBody,
  now: Date,
): Promise<BulkAuditUpdate[]> {
  const updatedEvents: BulkAuditUpdate[] = [];

  const updates = await Promise.all(
    candidates.map(async (candidate) => {
      try {
        const updated = await adminOpsRepository.transitionOrderStatus(
          candidate.orderId,
          candidate.previousStatus,
          input.orderStatus,
          now,
        );
        return { candidate, updated, failed: false };
      } catch (error) {
        logger.error(
          { error, orderId: candidate.orderId },
          "Failed to update order status during bulk update",
        );
        return { candidate, updated: null, failed: true };
      }
    }),
  );

  for (const { candidate, updated, failed } of updates) {
    if (failed) {
      results[candidate.index] = {
        orderId: candidate.orderId,
        outcome: "failed",
        previousStatus: candidate.previousStatus,
        orderStatus: input.orderStatus,
        code: "UPDATE_FAILED",
        reason: "Could not update order; refresh and retry",
      };
      continue;
    }

    if (!updated) {
      results[candidate.index] = buildConflictResult(
        candidate,
        input.orderStatus,
      );
      continue;
    }

    updatedEvents.push({
      orderId: candidate.orderId,
      previousStatus: candidate.previousStatus,
    });
    results[candidate.index] = buildUpdatedResult(
      candidate,
      updated,
      input.orderStatus,
    );
  }

  return updatedEvents;
}

export async function bulkUpdateOrderStatus(
  input: BulkOrderStatusBody,
  context: AuditRequestContext,
): Promise<BulkOrderStatusResult> {
  const now = new Date();
  const snapshots = await adminOpsRepository.findOrderStatusSnapshots(
    input.orderIds,
  );
  const snapshotById = new Map(
    snapshots.map((snapshot) => [String(snapshot._id), snapshot]),
  );
  const results: Array<BulkOrderResultItem | undefined> = new Array(
    input.orderIds.length,
  );
  const candidates = classifyBulkOrders(input, snapshotById, results);

  const updatedEvents = await applyBulkUpdates(candidates, results, input, now);
  const finalResults = results.filter(
    (result): result is BulkOrderResultItem => result !== undefined,
  );
  const counts = summarizeResults(finalResults);

  await recordBulkAudit({
    context,
    targetStatus: input.orderStatus,
    orderIds: input.orderIds,
    counts,
    updatedEvents,
  });

  return { ...counts, results: finalResults };
}

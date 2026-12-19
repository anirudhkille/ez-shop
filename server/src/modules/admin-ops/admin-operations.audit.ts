import { logger } from "@/config/logger";
import * as auditService from "@/modules/audit/audit.service";
import type { AuditRequestContext } from "@/modules/audit/audit.service";
import type {
  BulkOrderOutcomeCounts,
  BulkOrderResultItem,
} from "@/modules/admin-ops/admin-operations.types";
import type { OrderStatus } from "@/modules/admin-ops/admin-operations.rules";

export const AUDIT_ACTION_ORDER_STATUS_UPDATED = "order.status.updated";
export const AUDIT_ACTION_ORDER_BULK_STATUS = "order.status.bulk_updated";

export interface BulkAuditUpdate {
  orderId: string;
  previousStatus: string;
}

export interface BulkAuditInput {
  context: AuditRequestContext;
  targetStatus: OrderStatus;
  orderIds: string[];
  counts: BulkOrderOutcomeCounts;
  updatedEvents: BulkAuditUpdate[];
}

export async function recordBulkAudit({
  context,
  targetStatus,
  orderIds,
  counts,
  updatedEvents,
}: BulkAuditInput) {
  const perOrderTasks = updatedEvents.map((event) =>
    auditService.recordAudit({
      ...context,
      action: AUDIT_ACTION_ORDER_STATUS_UPDATED,
      entityType: "order",
      entityId: event.orderId,
      summary: `Order status changed from ${event.previousStatus} to ${targetStatus}`,
      metadata: {
        previousStatus: event.previousStatus,
        orderStatus: targetStatus,
        source: "admin_ops_bulk",
      },
    }),
  );

  const summaryTask = auditService.recordAudit({
    ...context,
    action: AUDIT_ACTION_ORDER_BULK_STATUS,
    entityType: "order",
    summary: `Bulk order status update to ${targetStatus}: ${counts.updated} updated, ${counts.skipped} skipped, ${counts.failed} failed`,
    metadata: {
      targetStatus,
      requested: orderIds.length,
      updated: counts.updated,
      skipped: counts.skipped,
      failed: counts.failed,
      orderIds,
    },
  });

  const settled = await Promise.allSettled([...perOrderTasks, summaryTask]);
  for (const outcome of settled) {
    if (outcome.status === "rejected") {
      logger.error(
        { error: outcome.reason },
        "Failed to record bulk order status audit event",
      );
    }
  }
}

export function summarizeResults(
  results: Pick<BulkOrderResultItem, "outcome">[],
): BulkOrderOutcomeCounts {
  return results.reduce<BulkOrderOutcomeCounts>(
    (counts, result) => {
      counts[result.outcome] += 1;
      return counts;
    },
    { updated: 0, skipped: 0, failed: 0 },
  );
}

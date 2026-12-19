"use client";

import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Pagination } from "@/components/shared/pagination";

import {
  AttentionEmptyRow,
  AttentionRow,
  AttentionToolbar,
  BulkFeedbackPanel,
} from "@/features/operations/attention-table-parts";
import { useBulkOrderStatus } from "@/features/operations/use-bulk-order-status";
import type { AttentionOrder } from "@/features/operations/types";

import type { IPagination } from "@/types";

const COLUMN_COUNT = 8;

interface AttentionTableProps {
  items: AttentionOrder[];
  pagination?: IPagination;
  staleCardCutoffMinutes: number;
}

export function AttentionTable({
  items,
  pagination,
  staleCardCutoffMinutes,
}: AttentionTableProps) {
  const bulk = useBulkOrderStatus(items);

  const allSelected =
    items.length > 0 && items.every((item) => bulk.selectedIds.has(item._id));
  const someSelected = items.some((item) =>
    bulk.selectedIds.has(item._id)
  );

  return (
    <section className="rounded-none border border-border bg-card">
      <div className="border-b border-border px-5 py-4">
        <h2 className="font-display text-lg font-semibold text-foreground">
          Orders needing attention
        </h2>
        <p className="mt-1 font-body text-xs text-muted-foreground">
          Stock conflicts, failed payments, and card orders pending for more
          than {staleCardCutoffMinutes} minutes.
        </p>
      </div>

      <AttentionToolbar
        targetStatus={bulk.targetStatus}
        onTargetChange={bulk.setTargetStatus}
        selectedCount={bulk.selectedIds.size}
        submitting={bulk.submitting}
        onApply={bulk.applyBulkUpdate}
      />

      {bulk.feedback ? (
        <BulkFeedbackPanel feedback={bulk.feedback} />
      ) : null}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <Checkbox
                checked={
                  allSelected ? true : someSelected ? "indeterminate" : false
                }
                onCheckedChange={bulk.toggleAll}
                aria-label="Select all orders on this page"
              />
            </TableHead>
            <TableHead>Order</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Payment</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Attention</TableHead>
            <TableHead>Placed</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <AttentionEmptyRow columnCount={COLUMN_COUNT} />
          ) : (
            items.map((item) => (
              <AttentionRow
                key={item._id}
                item={item}
                selected={bulk.selectedIds.has(item._id)}
                onToggle={bulk.toggleRow}
              />
            ))
          )}
        </TableBody>
      </Table>

      {pagination && pagination.total > 0 ? (
        <div className="border-t border-border px-4">
          <Pagination
            page={pagination.page}
            limit={pagination.limit}
            total={pagination.total}
            totalPages={pagination.totalPages}
          />
        </div>
      ) : null}
    </section>
  );
}

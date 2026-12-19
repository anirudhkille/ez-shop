"use client";

import Link from "next/link";

import { ClipboardList } from "lucide-react";

import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableCell, TableRow } from "@/components/ui/table";

import {
  formatCurrency,
  formatDateTime,
  shortId,
  statusLabel,
} from "@/features/operations/format";
import {
  AttentionReasonPill,
  OrderStatusPill,
  PaymentStatusPill,
} from "@/features/operations/status-pill";
import type { BulkFeedback } from "@/features/operations/use-bulk-order-status";
import type { AttentionOrder } from "@/features/operations/types";

const FEEDBACK_TEXT = {
  success: "text-success",
  warning: "text-warning",
  error: "text-destructive",
} as const;

export function BulkFeedbackPanel({ feedback }: { feedback: BulkFeedback }) {
  const issues = (feedback.results ?? []).filter(
    (result) => result.outcome !== "updated",
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-border px-4 py-3 font-body text-sm"
    >
      <p className={cn("font-medium", FEEDBACK_TEXT[feedback.tone])}>
        {feedback.message}
      </p>
      {issues.length > 0 ? (
        <ul className="mt-2 space-y-1 font-body text-xs text-muted-foreground">
          {issues.map((result) => (
            <li key={result.orderId} className="break-words">
              <span className="font-mono">#{shortId(result.orderId)}</span> —{" "}
              {statusLabel(result.outcome)}:{" "}
              {result.reason || result.code || "No details returned"}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function AttentionEmptyRow({ columnCount }: { columnCount: number }) {
  return (
    <TableRow>
      <TableCell colSpan={columnCount} className="h-40 text-center">
        <div className="flex flex-col items-center justify-center gap-2">
          <ClipboardList
            className="size-6 text-muted-foreground"
            aria-hidden
          />
          <p className="font-display text-lg font-semibold text-foreground">
            No orders need attention
          </p>
          <p className="max-w-md font-body text-sm text-muted-foreground">
            Stock conflicts, failed payments, and stale pending card orders will
            appear here.
          </p>
        </div>
      </TableCell>
    </TableRow>
  );
}

interface AttentionRowProps {
  item: AttentionOrder;
  selected: boolean;
  onToggle: (id: string, checked: boolean | "indeterminate") => void;
}

export function AttentionRow({ item, selected, onToggle }: AttentionRowProps) {
  return (
    <TableRow data-state={selected ? "selected" : undefined}>
      <TableCell
        className={cn(
          "relative",
          selected &&
            "before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary",
        )}
      >
        <Checkbox
          checked={selected}
          onCheckedChange={(checked) => onToggle(item._id, checked)}
          aria-label={`Select order ${shortId(item._id)}`}
        />
      </TableCell>
      <TableCell>
        <Link
          href={`/dashboard/orders/${item._id}`}
          className="font-mono text-sm font-medium text-foreground underline-offset-4 hover:underline"
          title={item._id}
        >
          #{shortId(item._id)}
        </Link>
      </TableCell>
      <TableCell>
        <div className="font-body text-sm font-medium text-foreground">
          {item.name || "—"}
        </div>
        {item.email ? (
          <div className="font-body text-xs text-muted-foreground">
            {item.email}
          </div>
        ) : null}
        {item.phone ? (
          <div className="font-body text-xs text-muted-foreground">
            {item.phone}
          </div>
        ) : null}
      </TableCell>
      <TableCell className="text-right font-body text-sm whitespace-nowrap text-foreground tabular-nums">
        {formatCurrency(item.totalAmount)}
      </TableCell>
      <TableCell>
        <div className="flex flex-col items-start gap-1">
          <PaymentStatusPill status={item.paymentStatus} />
          {item.paymentType ? (
            <span className="font-body text-[11px] text-muted-foreground uppercase">
              {item.paymentType}
            </span>
          ) : null}
        </div>
      </TableCell>
      <TableCell>
        <OrderStatusPill status={item.orderStatus} />
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {item.attentionReasons.length > 0 ? (
            item.attentionReasons.map((reason) => (
              <AttentionReasonPill key={reason} reason={reason} />
            ))
          ) : (
            <span className="font-body text-sm text-muted-foreground">—</span>
          )}
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <span className="font-body text-xs text-muted-foreground">
          {formatDateTime(item.createdAt)}
        </span>
      </TableCell>
    </TableRow>
  );
}

interface AttentionToolbarProps {
  targetStatus: string;
  onTargetChange: (value: string) => void;
  selectedCount: number;
  submitting: boolean;
  onApply: () => void;
}

export function AttentionToolbar({
  targetStatus,
  onTargetChange,
  selectedCount,
  submitting,
  onApply,
}: AttentionToolbarProps) {
  return (
    <div className="flex flex-wrap items-end gap-3 border-b border-border px-4 py-3">
      <div className="space-y-1.5">
        <label
          htmlFor="bulk-order-status"
          className="block font-body text-[13px] font-medium text-foreground"
        >
          Set order status
        </label>
        <Select
          value={targetStatus}
          onValueChange={onTargetChange}
          disabled={submitting}
        >
          <SelectTrigger
            id="bulk-order-status"
            aria-label="Set order status"
            className="w-[190px]"
          >
            <SelectValue placeholder="Choose status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="shipped">Shipped</SelectItem>
            <SelectItem value="delivered">Delivered</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Button
        type="button"
        size="sm"
        onClick={onApply}
        disabled={selectedCount === 0 || !targetStatus || submitting}
      >
        {submitting
          ? "Updating..."
          : selectedCount > 0
            ? `Update ${selectedCount} selected`
            : "Update selected"}
      </Button>

      <p className="ml-auto max-w-sm font-body text-xs text-muted-foreground">
        Forward fulfillment transitions only. Payment status and stock are not
        changed.
      </p>
    </div>
  );
}

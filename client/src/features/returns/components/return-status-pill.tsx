import type { TReturnRefundStatus, TReturnStatus } from "../types";

const STATUS_META: Record<TReturnStatus, { label: string; className: string }> =
  {
    requested: {
      label: "Requested",
      className: "border-warning/20 bg-warning/10 text-warning",
    },
    approved: {
      label: "Approved",
      className: "border-info/20 bg-info/10 text-info",
    },
    received: {
      label: "Received",
      className: "border-info/20 bg-info/10 text-info",
    },
    refunded: {
      label: "Refunded",
      className: "border-success/20 bg-success/10 text-success",
    },
    rejected: {
      label: "Rejected",
      className: "border-destructive/20 bg-destructive/10 text-destructive",
    },
    cancelled: {
      label: "Cancelled",
      className: "border-brand-border bg-muted/40 text-muted-foreground",
    },
  };

const REFUND_STATUS_META: Record<
  TReturnRefundStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending",
    className: "border-warning/20 bg-warning/10 text-warning",
  },
  processing: {
    label: "Processing",
    className: "border-info/20 bg-info/10 text-info",
  },
  succeeded: {
    label: "Succeeded",
    className: "border-success/20 bg-success/10 text-success",
  },
  failed: {
    label: "Failed",
    className: "border-destructive/20 bg-destructive/10 text-destructive",
  },
};

const fallbackMeta = {
  label: "Unknown",
  className: "border-brand-border bg-muted/40 text-muted-foreground",
};

export function ReturnStatusPill({ status }: { status: TReturnStatus }) {
  const meta = STATUS_META[status] ?? fallbackMeta;

  return (
    <span
      className={`font-body inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function RefundStatusPill({ status }: { status: TReturnRefundStatus }) {
  const meta = REFUND_STATUS_META[status] ?? fallbackMeta;

  return (
    <span
      className={`font-body inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

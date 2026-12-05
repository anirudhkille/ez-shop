import { cn } from "@/lib/utils";

import { Badge } from "@/components/ui/badge";

import {
  REFUND_STATUS_LABELS,
  refundStatusClass,
  RESTOCK_STATUS_LABELS,
  restockStatusClass,
  RETURN_STATUS_LABELS,
  returnStatusClass,
} from "@/features/returns/return-utils";

import type { RefundStatus, ReturnRestockStatus, ReturnStatus } from "@/types";

interface StatusPillProps<T extends string> {
  status: T;
  label: string;
  className: string;
}

function StatusPill<T extends string>({
  status,
  label,
  className,
}: StatusPillProps<T>) {
  return (
    <Badge variant="outline" className={cn("font-body", className)}>
      {label || status}
    </Badge>
  );
}

export function ReturnStatusPill({
  status,
  className,
}: {
  status: ReturnStatus;
  className?: string;
}) {
  return (
    <StatusPill
      status={status}
      label={RETURN_STATUS_LABELS[status]}
      className={cn(returnStatusClass(status), className)}
    />
  );
}

export function RefundStatusPill({
  status,
  className,
}: {
  status: RefundStatus;
  className?: string;
}) {
  return (
    <StatusPill
      status={status}
      label={REFUND_STATUS_LABELS[status]}
      className={cn(refundStatusClass(status), className)}
    />
  );
}

export function RestockStatusPill({
  status,
  className,
}: {
  status: ReturnRestockStatus;
  className?: string;
}) {
  return (
    <StatusPill
      status={status}
      label={RESTOCK_STATUS_LABELS[status]}
      className={cn(restockStatusClass(status), className)}
    />
  );
}

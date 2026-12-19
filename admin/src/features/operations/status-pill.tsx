import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import {
  ATTENTION_REASON_LABELS,
  statusLabel,
} from "@/features/operations/format";
import type { AttentionReason } from "@/features/operations/types";

type Tone = "neutral" | "success" | "warning" | "sale" | "info";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "text-muted-foreground",
  success: "text-success",
  warning: "text-warning",
  sale: "text-destructive",
  info: "text-info",
};

function Pill({
  label,
  tone = "neutral",
  className,
}: {
  label: string;
  tone?: Tone;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "border-transparent bg-secondary font-body whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      {label}
    </Badge>
  );
}

export function OrderStatusPill({ status }: { status: string }) {
  const tone: Tone =
    status === "delivered"
      ? "success"
      : status === "shipped"
        ? "info"
        : status === "processing"
          ? "warning"
          : "neutral";

  return <Pill label={statusLabel(status)} tone={tone} />;
}

export function PaymentStatusPill({ status }: { status: string }) {
  const tone: Tone =
    status === "paid"
      ? "success"
      : status === "failed"
        ? "sale"
        : status === "pending"
          ? "warning"
          : "neutral";

  return <Pill label={statusLabel(status)} tone={tone} />;
}

export function AttentionReasonPill({ reason }: { reason: AttentionReason }) {
  const tone: Tone =
    reason === "stale_pending_card"
      ? "warning"
      : reason === "stock_conflict" || reason === "failed_payment"
        ? "sale"
        : "neutral";

  return <Pill label={ATTENTION_REASON_LABELS[reason]} tone={tone} />;
}

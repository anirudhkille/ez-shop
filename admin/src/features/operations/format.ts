import type { AttentionReason } from "@/features/operations/types";

export function formatCurrency(value?: number | null) {
  const amount = Number.isFinite(value) ? Number(value) : 0;

  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function shortId(id?: string | null) {
  if (!id) return "—";
  return id.length > 8 ? id.slice(-8) : id;
}

export function statusLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const ATTENTION_REASON_LABELS: Record<AttentionReason, string> = {
  stock_conflict: "Stock conflict",
  failed_payment: "Payment failed",
  stale_pending_card: "Stale card payment",
};

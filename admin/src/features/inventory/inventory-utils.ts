import type { InventoryStatus } from "./inventory-types";

export const INVENTORY_STATUS_LABELS: Record<InventoryStatus, string> = {
  out: "Out of stock",
  low: "Low stock",
  overstock: "Overstock",
  healthy: "Healthy",
};

/** Soft-cloud badge fill with semantic text only, per DESIGN.md. */
export const INVENTORY_STATUS_CLASSES: Record<InventoryStatus, string> = {
  out: "border-transparent bg-secondary text-destructive",
  low: "border-transparent bg-secondary text-warning",
  overstock: "border-transparent bg-secondary text-info",
  healthy: "border-transparent bg-secondary text-success",
};

export const INVENTORY_FILTER_OPTIONS = [
  { label: "Out of stock", value: "out" },
  { label: "Low stock", value: "low" },
  { label: "Overstock", value: "overstock" },
  { label: "Healthy", value: "healthy" },
];

export function formatCurrency(value: number) {
  const amount = Number.isFinite(value) ? value : 0;

  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function formatInteger(value: number) {
  const amount = Number.isFinite(value) ? value : 0;

  return Math.round(amount).toLocaleString("en-IN");
}

export function formatUnits(value: number) {
  const amount = Number.isFinite(value) ? value : 0;

  return amount.toLocaleString("en-IN", { maximumFractionDigits: 1 });
}

export function formatVelocity(value: number) {
  const amount = Number.isFinite(value) ? value : 0;

  return `${amount.toFixed(2)}/day`;
}

export function formatDaysOfCover(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "∞";

  return `${value.toFixed(1)}d`;
}

export function formatComputedAt(value?: string | null) {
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

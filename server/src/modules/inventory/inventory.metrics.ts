import type {
  InventoryThresholds,
  StockStatus,
} from "@/modules/inventory/inventory.constants";

const finiteNonNegative = (value: number): number =>
  Number.isFinite(value) && value > 0 ? value : 0;

export const roundTo = (value: number, digits = 2): number => {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;

  return Math.round(value * factor) / factor;
};

/** Average units sold per day over the trailing demand window. */
export const velocityFor = (unitsSold: number, windowDays: number): number => {
  if (!Number.isFinite(windowDays) || windowDays <= 0) return 0;

  return finiteNonNegative(unitsSold) / windowDays;
};

/**
 * Days until stock reaches zero at the current velocity. Returns Infinity when
 * there is no demand in the window, which lets callers flag it as overstock and
 * serialize it as `null` in JSON responses.
 */
export const daysOfCover = (stock: number, velocity: number): number => {
  if (!Number.isFinite(velocity) || velocity <= 0) return Infinity;

  return finiteNonNegative(stock) / velocity;
};

export interface StockMetricsInput {
  stock: number;
  velocity: number;
  thresholds: InventoryThresholds;
}

export const classifyStock = ({
  stock,
  velocity,
  thresholds,
}: StockMetricsInput): StockStatus => {
  if (!Number.isFinite(stock) || stock <= 0) return "out";
  if (stock <= thresholds.lowStockThreshold) return "low";

  // Zero demand means infinite cover, so idle stock above the low threshold is
  // treated as overstock (dead stock) rather than healthy.
  return daysOfCover(stock, velocity) > thresholds.overstockDays
    ? "overstock"
    : "healthy";
};

/**
 * Items that still have stock but will run out inside the replenishment lead
 * time. Out-of-stock rows are excluded because they are counted separately.
 */
export const isStockoutRisk = ({
  stock,
  velocity,
  thresholds,
}: StockMetricsInput): boolean => {
  if (!Number.isFinite(stock) || stock <= 0) return false;
  if (!Number.isFinite(velocity) || velocity <= 0) return false;

  return daysOfCover(stock, velocity) <= thresholds.leadTimeDays;
};

export interface ReorderInput extends StockMetricsInput {
  thresholds: InventoryThresholds;
}

/**
 * Suggested purchase quantity:
 *   ceil(max(0, targetDays * velocity + safetyDays * velocity - stock))
 * capped at `maxReorderQty`. A tiny epsilon keeps exact whole numbers from
 * rounding up because of floating point division (e.g. 3 units / 30 days).
 */
export const suggestedReorderQty = ({
  stock,
  velocity,
  thresholds,
}: ReorderInput): number => {
  const safeStock = Number.isFinite(stock) ? Math.max(0, stock) : 0;
  const safeVelocity = Number.isFinite(velocity) ? Math.max(0, velocity) : 0;
  const target = (thresholds.targetDays + thresholds.safetyDays) * safeVelocity;
  const needed = Math.max(0, target - safeStock);
  const cap = thresholds.maxReorderQty > 0 ? thresholds.maxReorderQty : 10_000;
  const rounded = Math.ceil(needed - 1e-9);

  return Math.min(Math.max(0, rounded), cap);
};

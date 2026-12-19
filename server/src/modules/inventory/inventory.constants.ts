export const INVENTORY_STATUSES = [
  "out",
  "low",
  "overstock",
  "healthy",
] as const;

export type StockStatus = (typeof INVENTORY_STATUSES)[number];

export const STOCK_STATUS_FILTERS = ["all", ...INVENTORY_STATUSES] as const;

export type StockStatusFilter = (typeof STOCK_STATUS_FILTERS)[number];

/**
 * Knobs shared by every inventory endpoint. Query params may override the
 * demand/stock thresholds; `maxReorderQty` is a safety cap and stays fixed.
 */
export interface InventoryThresholds {
  lowStockThreshold: number;
  overstockDays: number;
  targetDays: number;
  safetyDays: number;
  leadTimeDays: number;
  windowDays: number;
  maxReorderQty: number;
}

export const DEFAULT_INVENTORY_THRESHOLDS: InventoryThresholds = {
  lowStockThreshold: 5,
  overstockDays: 60,
  targetDays: 30,
  safetyDays: 7,
  leadTimeDays: 14,
  windowDays: 30,
  maxReorderQty: 10_000,
};

export const INVENTORY_QUERY_DEFAULTS = {
  page: 1,
  limit: 20,
  maxLimit: 100,
  reorderLimit: 100,
  maxReorderLimit: 500,
  ...DEFAULT_INVENTORY_THRESHOLDS,
} as const;

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

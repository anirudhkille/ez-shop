import type { StockStatusFilter } from "@/modules/inventory/inventory.constants";
import { roundTo } from "@/modules/inventory/inventory.metrics";
import type { InventoryRow } from "@/modules/inventory/inventory.rows";

const riskRank = (row: InventoryRow): number => {
  if (row.status === "out") return 0;
  if (row.status === "low") return 1;
  if (row.stockoutRisk) return 2;
  if (row.status === "healthy") return 3;

  return 4;
};

/**
 * Risk-first ordering: out, low, stockout-risk, healthy, then overstock.
 * Within a band, fewer days of cover sorts first; no-sales rows sort last.
 */
export const compareInventoryRows = (
  a: InventoryRow,
  b: InventoryRow,
): number => {
  const rankDiff = riskRank(a) - riskRank(b);
  if (rankDiff !== 0) return rankDiff;

  const coverA = a.daysOfCover ?? Number.POSITIVE_INFINITY;
  const coverB = b.daysOfCover ?? Number.POSITIVE_INFINITY;
  if (coverA !== coverB) return coverA - coverB;

  if (a.velocity !== b.velocity) return b.velocity - a.velocity;
  if (a.suggestedReorder !== b.suggestedReorder) {
    return b.suggestedReorder - a.suggestedReorder;
  }

  return (
    a.productName.localeCompare(b.productName) || a.sku.localeCompare(b.sku)
  );
};

export const matchesInventorySearch = (
  row: InventoryRow,
  search?: string,
): boolean => {
  const needle = search?.trim().toLowerCase();
  if (!needle) return true;

  const haystack = [
    row.productName,
    row.slug,
    row.sku,
    row.color ?? "",
    row.size ?? "",
    row.variantId ?? "",
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(needle);
};

export interface StockSelection {
  status: StockStatusFilter;
  search?: string;
}

export const selectInventoryRows = (
  rows: InventoryRow[],
  { status, search }: StockSelection,
): InventoryRow[] =>
  rows
    .filter((row) => status === "all" || row.status === status)
    .filter((row) => matchesInventorySearch(row, search))
    .sort(compareInventoryRows);

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const paginateRows = <T>(
  rows: T[],
  page: number,
  limit: number,
): { items: T[]; pagination: Pagination } => {
  const safeLimit = Math.max(1, Math.floor(limit));
  const total = rows.length;
  const totalPages = Math.ceil(total / safeLimit);
  const safePage = Math.min(
    Math.max(1, Math.floor(page)),
    Math.max(1, totalPages),
  );
  const start = (safePage - 1) * safeLimit;

  return {
    items: rows.slice(start, start + safeLimit),
    pagination: { total, page: safePage, limit: safeLimit, totalPages },
  };
};

export interface InventorySummary {
  totalProducts: number;
  totalSkus: number;
  totalUnits: number;
  stockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  overstockCount: number;
  healthyCount: number;
  stockoutRiskCount: number;
  reorderUnits: number;
  reorderValue: number;
}

export const summarizeInventoryRows = (
  rows: InventoryRow[],
): InventorySummary => {
  const summary: InventorySummary = {
    totalProducts: new Set(rows.map((row) => row.productId)).size,
    totalSkus: rows.length,
    totalUnits: 0,
    stockValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    overstockCount: 0,
    healthyCount: 0,
    stockoutRiskCount: 0,
    reorderUnits: 0,
    reorderValue: 0,
  };

  for (const row of rows) {
    summary.totalUnits += row.stock;
    summary.stockValue += row.stockValue;
    summary.reorderUnits += row.suggestedReorder;
    summary.reorderValue += row.suggestedReorder * row.unitPrice;

    if (row.status === "out") summary.outOfStockCount += 1;
    else if (row.status === "low") summary.lowStockCount += 1;
    else if (row.status === "overstock") summary.overstockCount += 1;
    else summary.healthyCount += 1;

    if (row.stockoutRisk) summary.stockoutRiskCount += 1;
  }

  summary.stockValue = roundTo(summary.stockValue, 2);
  summary.reorderValue = roundTo(summary.reorderValue, 2);

  return summary;
};

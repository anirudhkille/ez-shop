import {
  MS_PER_DAY,
  type InventoryThresholds,
  type StockStatusFilter,
} from "@/modules/inventory/inventory.constants";
import * as inventoryRepository from "@/modules/inventory/inventory.repository";
import {
  allocateUnitsToRows,
  computeInventoryRow,
  expandProductRows,
  type InventoryRow,
  type InventoryRowBase,
} from "@/modules/inventory/inventory.rows";
import {
  compareInventoryRows,
  paginateRows,
  selectInventoryRows,
  summarizeInventoryRows,
  type InventorySummary,
} from "@/modules/inventory/inventory.selection";
import { AppError } from "@/utils/app-error";

export interface InventoryWindow {
  days: number;
  from: string;
  to: string;
}

export interface InventoryMeta {
  thresholds: InventoryThresholds;
  window: InventoryWindow;
  computedAt: string;
}

interface InventorySnapshot extends InventoryMeta {
  rows: InventoryRow[];
}

const buildSnapshot = async (
  thresholds: InventoryThresholds,
  productId?: string,
): Promise<InventorySnapshot> => {
  const now = new Date();
  const since = new Date(now.getTime() - thresholds.windowDays * MS_PER_DAY);

  const [products, sales] = await Promise.all([
    productId
      ? inventoryRepository
          .findPublishedProductById(productId)
          .then((product) => (product ? [product] : []))
      : inventoryRepository.findPublishedProducts(),
    inventoryRepository.aggregatePaidUnitsSince(since, productId),
  ]);

  if (productId && products.length === 0) {
    throw new AppError("Product not found", 404);
  }

  const bases: InventoryRowBase[] = products.flatMap(expandProductRows);
  const unitsByKey = allocateUnitsToRows(bases, sales);
  const rows = bases.map((base) =>
    computeInventoryRow(base, unitsByKey.get(base.key) ?? 0, thresholds),
  );

  return {
    rows,
    thresholds,
    window: {
      days: thresholds.windowDays,
      from: since.toISOString(),
      to: now.toISOString(),
    },
    computedAt: now.toISOString(),
  };
};

export const getInventoryOverview = async (
  thresholds: InventoryThresholds,
): Promise<InventorySummary & InventoryMeta> => {
  const snapshot = await buildSnapshot(thresholds);
  const summary = summarizeInventoryRows(snapshot.rows);

  return {
    ...summary,
    thresholds: snapshot.thresholds,
    window: snapshot.window,
    computedAt: snapshot.computedAt,
  };
};

export interface StockHealthQuery {
  page: number;
  limit: number;
  status: StockStatusFilter;
  search?: string;
}

export interface StockHealthResult {
  items: InventoryRow[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  meta: InventoryMeta;
}

export const getStockHealth = async (
  query: StockHealthQuery,
  thresholds: InventoryThresholds,
): Promise<StockHealthResult> => {
  const snapshot = await buildSnapshot(thresholds);
  const selected = selectInventoryRows(snapshot.rows, {
    status: query.status,
    search: query.search,
  });
  const { items, pagination } = paginateRows(selected, query.page, query.limit);

  return {
    items,
    pagination,
    meta: {
      thresholds: snapshot.thresholds,
      window: snapshot.window,
      computedAt: snapshot.computedAt,
    },
  };
};

export const getProductForecast = async (
  productId: string,
  thresholds: InventoryThresholds,
) => {
  const snapshot = await buildSnapshot(thresholds, productId);
  const first = snapshot.rows[0];

  if (!first) throw new AppError("Product not found", 404);

  return {
    product: {
      _id: first.productId,
      name: first.productName,
      slug: first.slug,
      image: first.image,
    },
    items: snapshot.rows,
    summary: summarizeInventoryRows(snapshot.rows),
    thresholds: snapshot.thresholds,
    window: snapshot.window,
    computedAt: snapshot.computedAt,
  };
};

export const getReorderPlan = async (
  limit: number,
  thresholds: InventoryThresholds,
) => {
  const snapshot = await buildSnapshot(thresholds);
  const candidates = snapshot.rows
    .filter((row) => row.suggestedReorder > 0)
    .sort(compareInventoryRows);
  const summary = summarizeInventoryRows(candidates);

  return {
    items: candidates.slice(0, limit),
    summary: {
      itemCount: candidates.length,
      returned: Math.min(limit, candidates.length),
      totalReorderUnits: summary.reorderUnits,
      estimatedCost: summary.reorderValue,
    },
    thresholds: snapshot.thresholds,
    window: snapshot.window,
    computedAt: snapshot.computedAt,
  };
};

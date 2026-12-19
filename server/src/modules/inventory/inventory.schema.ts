import {
  DEFAULT_INVENTORY_THRESHOLDS,
  INVENTORY_QUERY_DEFAULTS,
  type InventoryThresholds,
} from "@/modules/inventory/inventory.constants";
import { objectIdSchema, searchQuerySchema } from "@/validation/common.schema";
import { z } from "zod";

const thresholdSchema = z.object({
  lowStockThreshold: z.coerce
    .number()
    .int()
    .min(0)
    .max(10_000)
    .default(DEFAULT_INVENTORY_THRESHOLDS.lowStockThreshold),
  overstockDays: z.coerce
    .number()
    .int()
    .min(1)
    .max(3_650)
    .default(DEFAULT_INVENTORY_THRESHOLDS.overstockDays),
  targetDays: z.coerce
    .number()
    .int()
    .min(1)
    .max(365)
    .default(DEFAULT_INVENTORY_THRESHOLDS.targetDays),
  safetyDays: z.coerce
    .number()
    .int()
    .min(0)
    .max(365)
    .default(DEFAULT_INVENTORY_THRESHOLDS.safetyDays),
  leadTimeDays: z.coerce
    .number()
    .int()
    .min(0)
    .max(365)
    .default(DEFAULT_INVENTORY_THRESHOLDS.leadTimeDays),
  windowDays: z.coerce
    .number()
    .int()
    .min(1)
    .max(365)
    .default(DEFAULT_INVENTORY_THRESHOLDS.windowDays),
});

export const inventoryOverviewQuerySchema = thresholdSchema;

export const inventoryStockQuerySchema = thresholdSchema.extend({
  page: z.coerce.number().int().min(1).default(INVENTORY_QUERY_DEFAULTS.page),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(INVENTORY_QUERY_DEFAULTS.maxLimit)
    .default(INVENTORY_QUERY_DEFAULTS.limit),
  status: z.enum(["all", "out", "low", "overstock", "healthy"]).default("all"),
  search: searchQuerySchema,
});

export const inventoryForecastQuerySchema = thresholdSchema.extend({
  productId: objectIdSchema,
});

export const inventoryProductParamsSchema = z.object({
  productId: objectIdSchema,
});

export const inventoryReorderQuerySchema = thresholdSchema.extend({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(INVENTORY_QUERY_DEFAULTS.maxReorderLimit)
    .default(INVENTORY_QUERY_DEFAULTS.reorderLimit),
});

export type InventoryThresholdQuery = z.infer<typeof thresholdSchema>;
export type InventoryOverviewQuery = z.infer<
  typeof inventoryOverviewQuerySchema
>;
export type InventoryStockQuery = z.infer<typeof inventoryStockQuerySchema>;
export type InventoryForecastQuery = z.infer<
  typeof inventoryForecastQuerySchema
>;
export type InventoryReorderQuery = z.infer<typeof inventoryReorderQuerySchema>;

export const toThresholds = (
  query: InventoryThresholdQuery,
): InventoryThresholds => ({
  lowStockThreshold: query.lowStockThreshold,
  overstockDays: query.overstockDays,
  targetDays: query.targetDays,
  safetyDays: query.safetyDays,
  leadTimeDays: query.leadTimeDays,
  windowDays: query.windowDays,
  maxReorderQty: DEFAULT_INVENTORY_THRESHOLDS.maxReorderQty,
});

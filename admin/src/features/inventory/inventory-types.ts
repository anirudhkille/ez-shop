import type { IPagination } from "@/types";

export type InventoryStatus = "out" | "low" | "overstock" | "healthy";

export interface InventoryThresholds {
  lowStockThreshold: number;
  overstockDays: number;
  targetDays: number;
  safetyDays: number;
  leadTimeDays: number;
  windowDays: number;
  maxReorderQty: number;
}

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

export interface InventoryOverview extends InventoryMeta {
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

export interface InventoryRow {
  key: string;
  productId: string;
  productName: string;
  slug: string;
  image: string | null;
  variantId: string | null;
  color: string | null;
  size: string | null;
  sku: string;
  stock: number;
  unitPrice: number;
  stockValue: number;
  isProductLevel: boolean;
  unitsSold: number;
  velocity: number;
  /** `null` means no sales in the window (infinite cover). */
  daysOfCover: number | null;
  status: InventoryStatus;
  stockoutRisk: boolean;
  suggestedReorder: number;
}

export interface InventoryApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface InventoryStockResponse {
  success: boolean;
  message: string;
  data: InventoryRow[];
  pagination?: IPagination;
  meta?: InventoryMeta;
}

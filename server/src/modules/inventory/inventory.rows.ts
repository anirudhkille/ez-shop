import type {
  InventoryThresholds,
  StockStatus,
} from "@/modules/inventory/inventory.constants";
import {
  classifyStock,
  daysOfCover,
  isStockoutRisk,
  roundTo,
  suggestedReorderQty,
  velocityFor,
} from "@/modules/inventory/inventory.metrics";

export interface InventoryProductSize {
  size?: string | null;
  stock?: number | null;
  sku?: string | null;
  price?: number | null;
  discountPrice?: number | null;
}

export interface InventoryProductVariant {
  _id?: unknown;
  color?: string | null;
  sizes?: InventoryProductSize[] | null;
}

export interface InventoryProductLike {
  _id: unknown;
  name?: string | null;
  slug?: string | null;
  image?: string | null;
  price?: number | null;
  discountPrice?: number | null;
  stock?: number | null;
  variants?: InventoryProductVariant[] | null;
}

export interface InventoryRowBase {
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
}

export interface InventoryRow extends InventoryRowBase {
  unitsSold: number;
  velocity: number;
  /** Rounded days of cover; `null` means no sales in the window (infinite). */
  daysOfCover: number | null;
  status: StockStatus;
  stockoutRisk: boolean;
  suggestedReorder: number;
}

export interface SalesLine {
  productId: string;
  variantId?: string | null;
  size?: string | null;
  quantity: number;
}

const positivePrice = (value: unknown): number | undefined => {
  const amount = typeof value === "number" ? value : Number(value);

  return Number.isFinite(amount) && amount > 0 ? amount : undefined;
};

const nonNegativeStock = (value: unknown): number => {
  const amount = typeof value === "number" ? value : Number(value);

  return Number.isFinite(amount) && amount > 0 ? amount : 0;
};

const cleanText = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : null;
};

/**
 * Size-level price wins, then the product price. A positive discount price is
 * treated as the active selling price, matching how checkout prices lines.
 */
export const effectiveUnitPrice = (
  product: Pick<InventoryProductLike, "price" | "discountPrice">,
  size?: Pick<InventoryProductSize, "price" | "discountPrice">,
): number =>
  positivePrice(size?.discountPrice) ??
  positivePrice(size?.price) ??
  positivePrice(product.discountPrice) ??
  positivePrice(product.price) ??
  0;

const skuPart = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Deterministic fallback when a size row has no stored SKU. */
export const buildFallbackSku = (
  base: string,
  color: string | null,
  size: string | null,
): string => {
  const parts = [base, color, size]
    .filter((part): part is string => Boolean(part))
    .map(skuPart)
    .filter(Boolean);

  return parts.join("-");
};

const rowKey = (
  productId: string,
  variantId: string | null,
  size: string | null,
) => `${productId}::${variantId ?? "-"}::${size ?? "-"}`;

const baseRow = (
  product: InventoryProductLike,
  productId: string,
  details: {
    variantId: string | null;
    color: string | null;
    size: string | null;
    sku: string;
    stock: number;
    unitPrice: number;
    isProductLevel: boolean;
  },
): InventoryRowBase => ({
  key: rowKey(productId, details.variantId, details.size),
  productId,
  productName: cleanText(product.name) ?? cleanText(product.slug) ?? productId,
  slug: cleanText(product.slug) ?? "",
  image: cleanText(product.image),
  variantId: details.variantId,
  color: details.color,
  size: details.size,
  sku: details.sku,
  stock: details.stock,
  unitPrice: details.unitPrice,
  stockValue: roundTo(details.stock * details.unitPrice, 2),
  isProductLevel: details.isProductLevel,
});

const variantRows = (
  product: InventoryProductLike,
  productId: string,
  baseSku: string,
): InventoryRowBase[] =>
  (product.variants ?? []).flatMap((variant) => {
    const variantId =
      variant?._id === undefined || variant?._id === null
        ? null
        : String(variant._id);
    const color = cleanText(variant?.color);

    return (variant?.sizes ?? []).map((entry) => {
      const size = cleanText(entry?.size);
      const stock = nonNegativeStock(entry?.stock);
      const unitPrice = effectiveUnitPrice(product, entry);

      return baseRow(product, productId, {
        variantId,
        color,
        size,
        sku:
          cleanText(entry?.sku) ??
          buildFallbackSku(baseSku, color, size) ??
          baseSku,
        stock,
        unitPrice,
        isProductLevel: false,
      });
    });
  });

/**
 * Turns a published product into one analytics row per size. Products without
 * variant sizes (or with empty size lists) fall back to a single product-level
 * row using `product.stock`. When variant sizes exist, the product-level stock
 * is ignored so units are not double counted.
 */
export const expandProductRows = (
  product: InventoryProductLike,
): InventoryRowBase[] => {
  const productId = String(product._id);
  const baseSku = cleanText(product.slug) ?? productId;
  const rows = variantRows(product, productId, baseSku);

  if (rows.length > 0) return rows;

  const stock = nonNegativeStock(product.stock);
  const unitPrice = effectiveUnitPrice(product);

  return [
    baseRow(product, productId, {
      variantId: null,
      color: null,
      size: null,
      sku: buildFallbackSku(baseSku, null, null) || productId,
      stock,
      unitPrice,
      isProductLevel: true,
    }),
  ];
};

const resolveSaleTargets = (
  rows: InventoryRowBase[] | undefined,
  sale: SalesLine,
): InventoryRowBase[] => {
  if (!rows || rows.length === 0) return [];

  const variantId = cleanText(sale.variantId);
  const size = cleanText(sale.size);

  if (variantId && size) {
    const exact = rows.find(
      (row) => row.variantId === variantId && row.size === size,
    );
    if (exact) return [exact];
  }

  if (size) {
    const bySize = rows.filter((row) => row.size === size);
    if (bySize.length > 0) return bySize;
  }

  if (variantId) {
    const byVariant = rows.filter((row) => row.variantId === variantId);
    if (byVariant.length > 0) return byVariant;
  }

  return rows;
};

/**
 * Attributes paid order lines to inventory rows. Older orders have no
 * variantId/size snapshot, so unmatched lines are split evenly across the
 * matching size, variant or product rows instead of being dropped.
 */
export const allocateUnitsToRows = (
  rows: InventoryRowBase[],
  sales: SalesLine[],
): Map<string, number> => {
  const byProduct = new Map<string, InventoryRowBase[]>();

  for (const row of rows) {
    const list = byProduct.get(row.productId) ?? [];
    list.push(row);
    byProduct.set(row.productId, list);
  }

  const allocated = new Map<string, number>();

  for (const sale of sales) {
    const quantity = Number(sale.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) continue;

    const targets = resolveSaleTargets(byProduct.get(sale.productId), sale);
    if (targets.length === 0) continue;

    const share = quantity / targets.length;
    for (const row of targets) {
      allocated.set(row.key, (allocated.get(row.key) ?? 0) + share);
    }
  }

  return allocated;
};

export const computeInventoryRow = (
  base: InventoryRowBase,
  rawUnitsSold: number,
  thresholds: InventoryThresholds,
): InventoryRow => {
  const units = Number.isFinite(rawUnitsSold) ? Math.max(0, rawUnitsSold) : 0;
  const velocity = velocityFor(units, thresholds.windowDays);
  const metrics = { stock: base.stock, velocity, thresholds };
  const cover = daysOfCover(base.stock, velocity);

  return {
    ...base,
    unitsSold: roundTo(units, 2),
    velocity: roundTo(velocity, 3),
    daysOfCover: Number.isFinite(cover) ? roundTo(cover, 2) : null,
    status: classifyStock(metrics),
    stockoutRisk: isStockoutRisk(metrics),
    suggestedReorder: suggestedReorderQty(metrics),
  };
};

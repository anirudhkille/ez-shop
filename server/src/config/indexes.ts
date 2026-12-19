import mongoose from "mongoose";

import { logger } from "@/config/logger";

export interface CriticalIndexOptions {
  name: string;
  sparse?: boolean;
  unique?: boolean;
}

export interface CriticalIndexSpec {
  collection: string;
  keys: Record<string, 1 | -1>;
  options: CriticalIndexOptions;
}

/**
 * Indexes for hot query paths that the Mongoose schemas do not already declare.
 * Specs are applied through the native driver so a single failure can be logged
 * without aborting startup or the remaining indexes.
 *
 * Intentionally skipped because the schema already covers them:
 * - returns: { status, createdAt } and { user, createdAt } exist in return.model
 * - products: { publish, createdAt } and { publish, category } are covered by
 *   product_newest / product_category_newest in product.model
 * - reviews: there is no `status` field on Review, so product+status is invalid
 * - orders: the field is `sessionId`, not `stripeSessionId`
 */
export const CRITICAL_INDEX_SPECS: readonly CriticalIndexSpec[] = [
  {
    collection: "orders",
    keys: { user: 1, createdAt: -1 },
    options: { name: "orders_user_created_at" },
  },
  {
    collection: "orders",
    keys: { paymentStatus: 1, paymentType: 1, createdAt: -1 },
    options: { name: "orders_payment_status_type_created_at" },
  },
  {
    collection: "orders",
    keys: { orderStatus: 1, createdAt: -1 },
    options: { name: "orders_status_created_at" },
  },
  {
    collection: "orders",
    keys: { "products.product": 1 },
    options: { name: "orders_products_product" },
  },
  {
    collection: "orders",
    keys: { sessionId: 1 },
    options: { name: "orders_session_id", sparse: true },
  },
  {
    // Mongoose pluralizes ReturnRequest to "returnrequests".
    collection: "returnrequests",
    keys: { order: 1, status: 1 },
    options: { name: "return_requests_order_status" },
  },
  {
    collection: "reviews",
    keys: { user: 1, createdAt: -1 },
    options: { name: "reviews_user_created_at" },
  },
];

export interface IndexCollection {
  createIndex: (
    keys: Record<string, 1 | -1>,
    options?: CriticalIndexOptions,
  ) => Promise<unknown>;
}

export interface IndexConnection {
  collection: (name: string) => IndexCollection;
}

export interface IndexLogger {
  info?: (object: unknown, message?: string) => void;
  warn: (object: unknown, message?: string) => void;
  error?: (object: unknown, message?: string) => void;
}

export interface EnsureIndexesResult {
  ensured: string[];
  failed: { name: string; error: string }[];
}

export const indexKeySignature = (keys: Record<string, 1 | -1>): string =>
  Object.entries(keys)
    .map(([field, direction]) => `${field}:${direction}`)
    .join(",");

/** Returns duplicate (collection + key order) groups; there should be none. */
export const findDuplicateIndexSpecs = (
  specs: readonly CriticalIndexSpec[] = CRITICAL_INDEX_SPECS,
): CriticalIndexSpec[][] => {
  const groups = new Map<string, CriticalIndexSpec[]>();

  for (const spec of specs) {
    const id = `${spec.collection}::${indexKeySignature(spec.keys)}`;
    const existing = groups.get(id);

    if (existing) existing.push(spec);
    else groups.set(id, [spec]);
  }

  return [...groups.values()].filter((group) => group.length > 1);
};

export const ensureCriticalIndexes = async (
  specs: readonly CriticalIndexSpec[] = CRITICAL_INDEX_SPECS,
  connection: IndexConnection = mongoose.connection as unknown as IndexConnection,
  log: IndexLogger = logger,
): Promise<EnsureIndexesResult> => {
  const result: EnsureIndexesResult = { ensured: [], failed: [] };

  for (const spec of specs) {
    try {
      await connection
        .collection(spec.collection)
        .createIndex(spec.keys, spec.options);
      result.ensured.push(spec.options.name);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      result.failed.push({ name: spec.options.name, error: message });
      log.warn(
        {
          err: message,
          collection: spec.collection,
          index: spec.options.name,
        },
        "Failed to ensure critical index",
      );
    }
  }

  if (result.ensured.length > 0) {
    log.info?.(
      { count: result.ensured.length },
      "Ensured critical database indexes",
    );
  }

  return result;
};

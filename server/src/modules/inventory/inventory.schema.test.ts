import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  inventoryForecastQuerySchema,
  inventoryOverviewQuerySchema,
  inventoryProductParamsSchema,
  inventoryReorderQuerySchema,
  inventoryStockQuerySchema,
  toThresholds,
} from "./inventory.schema.js";

describe("inventory query schemas", () => {
  it("fills stock query defaults", () => {
    const parsed = inventoryStockQuerySchema.parse({});

    assert.deepEqual(parsed, {
      page: 1,
      limit: 20,
      status: "all",
      lowStockThreshold: 5,
      overstockDays: 60,
      targetDays: 30,
      safetyDays: 7,
      leadTimeDays: 14,
      windowDays: 30,
    });
    assert.equal(parsed.search, undefined);
  });

  it("coerces numeric overrides and trims search", () => {
    const parsed = inventoryStockQuerySchema.parse({
      page: "2",
      limit: "100",
      status: "low",
      search: "  tee  ",
      lowStockThreshold: "10",
      overstockDays: "90",
      targetDays: "45",
      safetyDays: "10",
      leadTimeDays: "7",
      windowDays: "14",
    });

    assert.equal(parsed.page, 2);
    assert.equal(parsed.status, "low");
    assert.equal(parsed.search, "tee");
    assert.equal(parsed.lowStockThreshold, 10);
    assert.equal(parsed.windowDays, 14);
  });

  it("rejects invalid pagination, filters and thresholds", () => {
    assert.equal(
      inventoryStockQuerySchema.safeParse({ limit: "101" }).success,
      false,
    );
    assert.equal(
      inventoryStockQuerySchema.safeParse({ page: "0" }).success,
      false,
    );
    assert.equal(
      inventoryStockQuerySchema.safeParse({ status: "critical" }).success,
      false,
    );
    assert.equal(
      inventoryStockQuerySchema.safeParse({ lowStockThreshold: "-1" }).success,
      false,
    );
    assert.equal(
      inventoryStockQuerySchema.safeParse({ overstockDays: "0" }).success,
      false,
    );
    assert.equal(
      inventoryStockQuerySchema.safeParse({ windowDays: "400" }).success,
      false,
    );
    assert.equal(
      inventoryStockQuerySchema.safeParse({ search: "x".repeat(121) }).success,
      false,
    );
  });

  it("validates overview, forecast and reorder queries", () => {
    assert.equal(inventoryOverviewQuerySchema.safeParse({}).success, true);

    const productId = "507f1f77bcf86cd799439011";
    assert.equal(
      inventoryForecastQuerySchema.safeParse({ productId }).success,
      true,
    );
    assert.equal(
      inventoryForecastQuerySchema.safeParse({ productId: "bad" }).success,
      false,
    );
    assert.equal(inventoryForecastQuerySchema.safeParse({}).success, false);
    assert.equal(
      inventoryProductParamsSchema.safeParse({ productId }).success,
      true,
    );
    assert.equal(
      inventoryProductParamsSchema.safeParse({ productId: "bad" }).success,
      false,
    );

    const reorder = inventoryReorderQuerySchema.parse({});
    assert.equal(reorder.limit, 100);
    assert.equal(
      inventoryReorderQuerySchema.safeParse({ limit: "501" }).success,
      false,
    );
  });

  it("maps parsed thresholds and keeps the reorder cap fixed", () => {
    const parsed = inventoryOverviewQuerySchema.parse({
      lowStockThreshold: "8",
    });
    const thresholds = toThresholds(parsed);

    assert.equal(thresholds.lowStockThreshold, 8);
    assert.equal(thresholds.targetDays, 30);
    assert.equal(thresholds.maxReorderQty, 10000);
  });
});

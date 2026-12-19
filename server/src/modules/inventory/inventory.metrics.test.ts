import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_INVENTORY_THRESHOLDS } from "./inventory.constants.js";
import {
  classifyStock,
  daysOfCover,
  isStockoutRisk,
  roundTo,
  suggestedReorderQty,
  velocityFor,
} from "./inventory.metrics.js";

const thresholds = DEFAULT_INVENTORY_THRESHOLDS;

describe("inventory velocity", () => {
  it("divides units by the window length", () => {
    assert.equal(velocityFor(30, 30), 1);
    assert.equal(velocityFor(3, 30), 0.1);
    assert.equal(velocityFor(5, 10), 0.5);
  });

  it("returns zero for missing sales or invalid windows", () => {
    assert.equal(velocityFor(0, 30), 0);
    assert.equal(velocityFor(-5, 30), 0);
    assert.equal(velocityFor(10, 0), 0);
    assert.equal(velocityFor(10, Number.NaN), 0);
  });
});

describe("inventory days of cover", () => {
  it("divides stock by velocity", () => {
    assert.equal(daysOfCover(10, 2), 5);
    assert.equal(daysOfCover(0, 2), 0);
  });

  it("returns Infinity without demand and ignores negative stock", () => {
    assert.equal(daysOfCover(10, 0), Number.POSITIVE_INFINITY);
    assert.equal(daysOfCover(10, -1), Number.POSITIVE_INFINITY);
    assert.equal(daysOfCover(-5, 2), 0);
  });
});

describe("inventory stock classification", () => {
  it("flags non-positive stock as out", () => {
    assert.equal(classifyStock({ stock: 0, velocity: 1, thresholds }), "out");
    assert.equal(classifyStock({ stock: -3, velocity: 0, thresholds }), "out");
  });

  it("flags stock at or below the low threshold as low", () => {
    assert.equal(classifyStock({ stock: 5, velocity: 1, thresholds }), "low");
    assert.equal(classifyStock({ stock: 1, velocity: 0, thresholds }), "low");
  });

  it("classifies cover above the overstock window as overstock", () => {
    assert.equal(
      classifyStock({ stock: 61, velocity: 1, thresholds }),
      "overstock",
    );
    assert.equal(
      classifyStock({ stock: 60, velocity: 1, thresholds }),
      "healthy",
    );
    // No sales for the window means infinite cover for stock above low.
    assert.equal(
      classifyStock({ stock: 6, velocity: 0, thresholds }),
      "overstock",
    );
  });

  it("uses custom thresholds", () => {
    const custom = { ...thresholds, lowStockThreshold: 2, overstockDays: 10 };
    assert.equal(
      classifyStock({ stock: 3, velocity: 0.3, thresholds: custom }),
      "healthy",
    );
    assert.equal(
      classifyStock({ stock: 3, velocity: 0.2, thresholds: custom }),
      "overstock",
    );
  });
});

describe("inventory stockout risk", () => {
  it("flags in-stock items that run out within the lead time", () => {
    assert.equal(isStockoutRisk({ stock: 10, velocity: 1, thresholds }), true);
    assert.equal(isStockoutRisk({ stock: 14, velocity: 1, thresholds }), true);
    assert.equal(isStockoutRisk({ stock: 15, velocity: 1, thresholds }), false);
  });

  it("ignores out-of-stock items and zero-demand items", () => {
    assert.equal(isStockoutRisk({ stock: 0, velocity: 1, thresholds }), false);
    assert.equal(isStockoutRisk({ stock: 10, velocity: 0, thresholds }), false);
  });
});

describe("inventory suggested reorder quantity", () => {
  it("covers target days plus safety stock minus current stock", () => {
    assert.equal(
      suggestedReorderQty({ stock: 0, velocity: 2, thresholds }),
      74,
    );
    assert.equal(
      suggestedReorderQty({ stock: 50, velocity: 2, thresholds }),
      24,
    );
    assert.equal(
      suggestedReorderQty({ stock: 100, velocity: 2, thresholds }),
      0,
    );
  });

  it("returns zero without demand and handles out-of-stock demand", () => {
    assert.equal(suggestedReorderQty({ stock: 1, velocity: 0, thresholds }), 0);
    assert.equal(
      suggestedReorderQty({ stock: 0, velocity: 0.5, thresholds }),
      19,
    );
  });

  it("does not round whole numbers up because of float drift", () => {
    const exact = { ...thresholds, safetyDays: 0 };
    assert.equal(
      suggestedReorderQty({
        stock: 3,
        velocity: velocityFor(3, 30),
        thresholds: exact,
      }),
      0,
    );
  });

  it("caps the suggestion at maxReorderQty and clamps negative stock", () => {
    const capped = { ...thresholds, maxReorderQty: 100 };
    assert.equal(
      suggestedReorderQty({ stock: 0, velocity: 10, thresholds: capped }),
      100,
    );
    assert.equal(
      suggestedReorderQty({ stock: -10, velocity: 1, thresholds }),
      37,
    );
  });
});

describe("roundTo", () => {
  it("rounds finite values and sanitizes non-finite ones", () => {
    assert.equal(roundTo(1.234, 2), 1.23);
    assert.equal(roundTo(1.236, 2), 1.24);
    assert.equal(roundTo(12.3456, 2), 12.35);
    assert.equal(roundTo(Number.POSITIVE_INFINITY, 2), 0);
  });
});

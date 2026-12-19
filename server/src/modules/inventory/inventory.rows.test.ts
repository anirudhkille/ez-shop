import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_INVENTORY_THRESHOLDS } from "./inventory.constants.js";
import {
  allocateUnitsToRows,
  buildFallbackSku,
  computeInventoryRow,
  effectiveUnitPrice,
  expandProductRows,
  type InventoryRow,
  type InventoryRowBase,
} from "./inventory.rows.js";
import {
  compareInventoryRows,
  paginateRows,
  selectInventoryRows,
  summarizeInventoryRows,
} from "./inventory.selection.js";

const thresholds = DEFAULT_INVENTORY_THRESHOLDS;

const product = {
  _id: "p1",
  name: "Classic Tee",
  slug: "classic-tee",
  image: "https://cdn.example.com/tee.jpg",
  price: 1000,
  discountPrice: 800,
  stock: 999,
  variants: [
    {
      _id: "v1",
      color: "Black",
      sizes: [
        { size: "M", stock: 10, sku: "TEE-BLK-M" },
        { size: "L", stock: 2, sku: "" },
      ],
    },
    {
      _id: "v2",
      color: "White",
      sizes: [
        {
          size: "M",
          stock: 0,
          price: 1100,
          discountPrice: 0,
        },
      ],
    },
  ],
};

describe("inventory product expansion", () => {
  it("creates one row per variant size and ignores product-level stock", () => {
    const rows = expandProductRows(product);

    assert.equal(rows.length, 3);
    assert.equal(rows[0].key, "p1::v1::M");
    assert.equal(rows[0].sku, "TEE-BLK-M");
    assert.equal(rows[0].stock, 10);
    assert.equal(rows[0].unitPrice, 800);
    assert.equal(rows[0].stockValue, 8000);
    assert.equal(rows[0].isProductLevel, false);
    assert.equal(rows[1].sku, "classic-tee-black-l");
    assert.equal(rows[2].unitPrice, 1100);
    assert.equal(rows[2].stock, 0);
  });

  it("falls back to a product-level row without variant sizes", () => {
    const rows = expandProductRows({
      _id: "p2",
      name: "Gift Card",
      slug: "gift-card",
      price: 500,
      discountPrice: 0,
      stock: 7,
      variants: [{ _id: "v1", color: "Red", sizes: [] }],
    });

    assert.equal(rows.length, 1);
    assert.equal(rows[0].isProductLevel, true);
    assert.equal(rows[0].variantId, null);
    assert.equal(rows[0].size, null);
    assert.equal(rows[0].sku, "gift-card");
    assert.equal(rows[0].stock, 7);
    assert.equal(rows[0].unitPrice, 500);
  });

  it("uses effective price fallbacks and sanitizes invalid stock", () => {
    assert.equal(effectiveUnitPrice({ price: 500 }, { price: 700 }), 700);
    assert.equal(effectiveUnitPrice({ price: 500, discountPrice: 450 }), 450);
    assert.equal(effectiveUnitPrice({ price: 500 }), 500);
    assert.equal(effectiveUnitPrice({}), 0);
    assert.equal(
      buildFallbackSku("Classic Tee", "Sky Blue", "XL"),
      "classic-tee-sky-blue-xl",
    );

    const rows = expandProductRows({
      _id: "p3",
      slug: "p3",
      price: 0,
      stock: -4,
      variants: [
        { _id: "v1", color: "Black", sizes: [{ size: "M", stock: -2 }] },
      ],
    });
    assert.equal(rows[0].stock, 0);
    assert.equal(rows[0].stockValue, 0);
  });
});

describe("inventory paid units allocation", () => {
  const rows = expandProductRows(product);

  it("matches exact variant and size sales", () => {
    const allocations = allocateUnitsToRows(rows, [
      { productId: "p1", variantId: "v1", size: "M", quantity: 4 },
      { productId: "p1", variantId: "v2", size: "M", quantity: 1 },
    ]);

    assert.equal(allocations.get("p1::v1::M"), 4);
    assert.equal(allocations.get("p1::v2::M"), 1);
    assert.equal(allocations.get("p1::v1::L"), undefined);
  });

  it("splits legacy lines missing variant/size across product rows", () => {
    const allocations = allocateUnitsToRows(rows, [
      { productId: "p1", variantId: null, size: null, quantity: 6 },
    ]);

    assert.equal(allocations.get("p1::v1::M"), 2);
    assert.equal(allocations.get("p1::v1::L"), 2);
    assert.equal(allocations.get("p1::v2::M"), 2);
  });

  it("falls back to size matches, then variant matches, then all rows", () => {
    const allocations = allocateUnitsToRows(rows, [
      { productId: "p1", variantId: null, size: "M", quantity: 4 },
      { productId: "p1", variantId: "v1", size: null, quantity: 2 },
      { productId: "p1", variantId: "gone", size: "L", quantity: 3 },
    ]);

    assert.equal(allocations.get("p1::v1::M"), 2 + 1);
    assert.equal(allocations.get("p1::v1::L"), 1 + 3);
    assert.equal(allocations.get("p1::v2::M"), 2);
  });

  it("ignores unknown products and non-positive quantities", () => {
    const allocations = allocateUnitsToRows(rows, [
      { productId: "nope", quantity: 3 },
      { productId: "p1", variantId: "v1", size: "M", quantity: 0 },
      { productId: "p1", variantId: "v1", size: "M", quantity: -2 },
    ]);

    assert.equal(allocations.size, 0);
  });
});

const baseRow = (
  overrides: Partial<InventoryRowBase> = {},
): InventoryRowBase => ({
  key: "p1::v1::M",
  productId: "p1",
  productName: "Classic Tee",
  slug: "classic-tee",
  image: null,
  variantId: "v1",
  color: "Black",
  size: "M",
  sku: "TEE-BLK-M",
  stock: 10,
  unitPrice: 800,
  stockValue: 8000,
  isProductLevel: false,
  ...overrides,
});

describe("inventory row metrics", () => {
  it("computes velocity, cover, status, risk and reorder", () => {
    const row = computeInventoryRow(baseRow(), 30, thresholds);

    assert.equal(row.unitsSold, 30);
    assert.equal(row.velocity, 1);
    assert.equal(row.daysOfCover, 10);
    assert.equal(row.status, "healthy");
    assert.equal(row.stockoutRisk, true);
    assert.equal(row.suggestedReorder, 27);
  });

  it("uses null days of cover for zero-sales items", () => {
    const row = computeInventoryRow(baseRow(), 0, thresholds);

    assert.equal(row.velocity, 0);
    assert.equal(row.daysOfCover, null);
    assert.equal(row.status, "overstock");
    assert.equal(row.stockoutRisk, false);
    assert.equal(row.suggestedReorder, 0);
  });

  it("serializes out-of-stock rows with zero cover", () => {
    const row = computeInventoryRow(
      baseRow({ stock: 0, stockValue: 0 }),
      60,
      thresholds,
    );

    assert.equal(row.daysOfCover, 0);
    assert.equal(row.status, "out");
    assert.equal(row.stockoutRisk, false);
    assert.equal(row.suggestedReorder, 74);
  });
});

const makeRow = (
  overrides: Partial<InventoryRow> & { key: string },
): InventoryRow => ({
  productId: "p1",
  productName: "Classic Tee",
  slug: "classic-tee",
  image: null,
  variantId: "v1",
  color: "Black",
  size: "M",
  sku: "TEE-BLK-M",
  stock: 10,
  unitPrice: 800,
  stockValue: 8000,
  isProductLevel: false,
  unitsSold: 30,
  velocity: 1,
  daysOfCover: 10,
  status: "healthy",
  stockoutRisk: false,
  suggestedReorder: 0,
  ...overrides,
});

describe("inventory selection and pagination", () => {
  it("sorts by risk rank then days of cover", () => {
    const rows = [
      makeRow({ key: "over", status: "overstock", daysOfCover: 90 }),
      makeRow({ key: "healthy", status: "healthy", daysOfCover: 40 }),
      makeRow({
        key: "risk",
        status: "healthy",
        daysOfCover: 12,
        stockoutRisk: true,
      }),
      makeRow({ key: "low", status: "low", daysOfCover: 3 }),
      makeRow({ key: "out", status: "out", daysOfCover: 0, stock: 0 }),
    ];

    const selected = selectInventoryRows(rows, { status: "all" });

    assert.deepEqual(
      selected.map((row) => row.key),
      ["out", "low", "risk", "healthy", "over"],
    );
    const sortedCopy = [...rows].sort(compareInventoryRows);
    assert.deepEqual(
      sortedCopy.map((row) => row.key),
      ["out", "low", "risk", "healthy", "over"],
    );
  });

  it("treats null cover as infinite and sorts by velocity then reorder", () => {
    const rows = [
      makeRow({
        key: "b",
        status: "overstock",
        daysOfCover: null,
        velocity: 0,
        suggestedReorder: 0,
      }),
      makeRow({
        key: "a",
        status: "overstock",
        daysOfCover: null,
        velocity: 0,
        suggestedReorder: 0,
        productName: "A Product",
      }),
      makeRow({
        key: "fast",
        status: "overstock",
        daysOfCover: 80,
        velocity: 2,
      }),
    ];

    const selected = selectInventoryRows(rows, { status: "all" });
    assert.deepEqual(
      selected.map((row) => row.key),
      ["fast", "a", "b"],
    );
  });

  it("filters by status and searches product, sku, color and size", () => {
    const rows = [
      makeRow({
        key: "a",
        productName: "Classic Tee",
        sku: "TEE-BLK-M",
        color: "Black",
        size: "M",
      }),
      makeRow({
        key: "b",
        productName: "Denim Jacket",
        sku: "JKT-BLU-L",
        color: "Blue",
        size: "L",
        status: "low",
      }),
    ];

    assert.equal(selectInventoryRows(rows, { status: "low" }).length, 1);
    assert.equal(
      selectInventoryRows(rows, { status: "all", search: "jacket" }).length,
      1,
    );
    assert.equal(
      selectInventoryRows(rows, { status: "all", search: "tee-blk" }).length,
      1,
    );
    assert.equal(
      selectInventoryRows(rows, { status: "all", search: "blue" }).length,
      1,
    );
    assert.equal(
      selectInventoryRows(rows, { status: "all", search: "zzz" }).length,
      0,
    );
  });

  it("paginates rows and computes total pages", () => {
    const rows = Array.from({ length: 5 }, (_, index) =>
      makeRow({ key: `row-${index}` }),
    );

    const page = paginateRows(rows, 2, 2);

    assert.deepEqual(
      page.items.map((row) => row.key),
      ["row-2", "row-3"],
    );
    assert.deepEqual(page.pagination, {
      total: 5,
      page: 2,
      limit: 2,
      totalPages: 3,
    });

    const clamped = paginateRows(rows, 99, 2);
    assert.equal(clamped.pagination.page, 3);
    assert.deepEqual(
      clamped.items.map((row) => row.key),
      ["row-4"],
    );

    const empty = paginateRows([], 1, 20);
    assert.equal(empty.items.length, 0);
    assert.equal(empty.pagination.totalPages, 0);
  });
});

describe("inventory summary", () => {
  it("aggregates counts, value and reorder totals", () => {
    const rows = [
      makeRow({
        key: "out",
        status: "out",
        stock: 0,
        stockValue: 0,
        suggestedReorder: 10,
        unitPrice: 100,
        stockoutRisk: false,
      }),
      makeRow({
        key: "low",
        status: "low",
        stock: 2,
        stockValue: 400,
        suggestedReorder: 5,
        unitPrice: 200,
        stockoutRisk: true,
      }),
      makeRow({
        key: "risk",
        status: "healthy",
        stock: 10,
        stockValue: 2000,
        suggestedReorder: 3,
        unitPrice: 200,
        stockoutRisk: true,
      }),
      makeRow({
        key: "over",
        status: "overstock",
        stock: 40,
        stockValue: 4000,
        suggestedReorder: 0,
        unitPrice: 100,
        stockoutRisk: false,
        productId: "p2",
      }),
    ];

    const summary = summarizeInventoryRows(rows);

    assert.deepEqual(summary, {
      totalProducts: 2,
      totalSkus: 4,
      totalUnits: 52,
      stockValue: 6400,
      lowStockCount: 1,
      outOfStockCount: 1,
      overstockCount: 1,
      healthyCount: 1,
      stockoutRiskCount: 2,
      reorderUnits: 18,
      reorderValue: 2600,
    });
  });
});

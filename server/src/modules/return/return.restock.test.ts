import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveStockTarget } from "@/modules/product/services/product.service.js";
import { itemsToRestock, summarizeRestockStatus } from "./return.restock.js";

const product = {
  variants: [
    {
      _id: "v1",
      color: "Black",
      sizes: [
        { size: "M", sku: "BLK-M", stock: 1 },
        { size: "L", sku: "BLK-L", stock: 2 },
      ],
    },
    {
      _id: "v2",
      color: "White",
      sizes: [
        { size: "M", sku: "WHT-M", stock: 1 },
        { size: "L", sku: "DUP", stock: 1 },
      ],
    },
    {
      _id: "v3",
      color: "Red",
      sizes: [{ size: "M", sku: "DUP", stock: 1 }],
    },
  ],
};

describe("restock target resolution", () => {
  it("prefers the variant id and size", () => {
    assert.deepEqual(
      resolveStockTarget(product, { variantId: "v1", size: "M" }),
      { kind: "variant", variantId: "v1", size: "M" },
    );
  });

  it("falls back to the SKU snapshot", () => {
    assert.deepEqual(resolveStockTarget(product, { sku: "BLK-L" }), {
      kind: "variant",
      variantId: "v1",
      size: "L",
    });
  });

  it("prefers the snapshot colour when a SKU is duplicated", () => {
    assert.deepEqual(
      resolveStockTarget(product, { sku: "DUP", color: "Red" }),
      { kind: "variant", variantId: "v3", size: "M" },
    );
  });

  it("uses the first deterministic match for a duplicate SKU without colour", () => {
    assert.deepEqual(resolveStockTarget(product, { sku: "DUP" }), {
      kind: "variant",
      variantId: "v2",
      size: "L",
    });
  });

  it("falls back to colour and size", () => {
    assert.deepEqual(
      resolveStockTarget(product, { color: "White", size: "M" }),
      { kind: "variant", variantId: "v2", size: "M" },
    );
  });

  it("falls back to product-level stock", () => {
    assert.deepEqual(resolveStockTarget(product, { size: "XL" }), {
      kind: "product",
    });
    assert.deepEqual(resolveStockTarget({}, { sku: "BLK-M" }), {
      kind: "product",
    });
  });
});

describe("restock idempotency", () => {
  it("never processes an item that is already done or skipped", () => {
    const items = [
      { orderLineId: "a", restock: "done" },
      { orderLineId: "b", restock: "skipped" },
      { orderLineId: "c", restock: "pending" },
      { orderLineId: "d", restock: "failed" },
    ];

    assert.deepEqual(
      itemsToRestock(items).map((item) => item.orderLineId),
      ["c", "d"],
    );
  });

  it("summarizes the outcome of a receive attempt", () => {
    assert.equal(summarizeRestockStatus([{ restock: "done" }]), "done");
    assert.equal(
      summarizeRestockStatus([{ restock: "done" }, { restock: "skipped" }]),
      "done",
    );
    assert.equal(summarizeRestockStatus([{ restock: "skipped" }]), "skipped");
    assert.equal(
      summarizeRestockStatus([{ restock: "pending" }, { restock: "done" }]),
      "partial",
    );
    assert.equal(
      summarizeRestockStatus([{ restock: "failed" }, { restock: "done" }]),
      "failed",
    );
  });
});

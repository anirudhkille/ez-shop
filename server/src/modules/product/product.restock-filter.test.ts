import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Types } from "mongoose";

import { sizeRestockFilter } from "@/modules/product/product.repository.js";

const productId = new Types.ObjectId().toString();
const variantId = new Types.ObjectId().toString();

describe("size restock filter", () => {
  it("matches the variant and size on the same variant element", () => {
    const filter = sizeRestockFilter(productId, variantId, "M", "key-1");

    assert.deepEqual(Object.keys(filter.variants), ["$elemMatch"]);
    assert.equal(String(filter.variants.$elemMatch._id), variantId);
    assert.deepEqual(filter.variants.$elemMatch.sizes, {
      $elemMatch: { size: "M" },
    });
  });

  it("does not put the variant and size conditions at the top level", () => {
    const filter = sizeRestockFilter(productId, variantId, "M", "key-1");

    assert.equal("variants._id" in filter, false);
    assert.equal("variants.sizes.size" in filter, false);
  });

  it("skips a return line that was already restocked", () => {
    const filter = sizeRestockFilter(productId, variantId, "M", "key-1");

    assert.deepEqual(filter.restockKeys, { $ne: "key-1" });
  });
});

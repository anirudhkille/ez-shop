import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cartLineMatch } from "@/modules/cart/cart.repository.js";

describe("cart line match", () => {
  it("matches the product, variant and size of a line", () => {
    assert.deepEqual(
      cartLineMatch({ productId: "p1", variantId: "v1", size: "M" }),
      { product: "p1", variantId: "v1", size: "M" },
    );
  });

  it("matches an absent variant or size as null, so plain products dedupe too", () => {
    assert.deepEqual(cartLineMatch({ productId: "p1" }), {
      product: "p1",
      variantId: null,
      size: null,
    });
  });

  it("keeps different sizes of the same variant as separate lines", () => {
    assert.notDeepEqual(
      cartLineMatch({ productId: "p1", variantId: "v1", size: "M" }),
      cartLineMatch({ productId: "p1", variantId: "v1", size: "L" }),
    );
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  assertRefundWithinCap,
  computeRefund,
  refundableRemaining,
  resolveShippingReimbursement,
  toPaise,
  toRupees,
  type RefundOrder,
} from "./return.math.js";

const order = (over: Partial<RefundOrder> = {}): RefundOrder => ({
  subtotal: 2000,
  discount: 200,
  deliveryCharge: 0,
  totalAmount: 1800,
  refundedAmount: 0,
  lines: [
    { id: "a", price: 600, quantity: 2 },
    { id: "b", price: 800, quantity: 1 },
  ],
  ...over,
});

describe("return money precision", () => {
  it("converts rupees to integer paise without floating drift", () => {
    assert.equal(toPaise(333.33), 33333);
    assert.equal(toPaise(0.1 + 0.2), 30);
    assert.equal(toRupees(33333), 333.33);
  });
});

describe("computeRefund", () => {
  it("allocates a proportional coupon discount for a partial return", () => {
    const result = computeRefund({
      order: order(),
      requestItems: [{ orderLineId: "a", quantity: 1, reason: "size_fit" }],
    });

    assert.deepEqual(result.items[0], {
      orderLineId: "a",
      quantity: 1,
      unitPrice: 600,
      grossAmount: 600,
      allocatedDiscount: 60,
      refundAmount: 540,
    });
    assert.equal(result.refundTotal, 540);
  });

  it("scales the discount with the returned quantity", () => {
    const result = computeRefund({
      order: order(),
      requestItems: [{ orderLineId: "a", quantity: 2, reason: "size_fit" }],
    });

    assert.equal(result.items[0].grossAmount, 1200);
    assert.equal(result.items[0].allocatedDiscount, 120);
    assert.equal(result.items[0].refundAmount, 1080);
  });

  it("never refunds delivery when the whole order is returned", () => {
    const result = computeRefund({
      order: order(),
      requestItems: [
        { orderLineId: "a", quantity: 2, reason: "changed_mind" },
        { orderLineId: "b", quantity: 1, reason: "changed_mind" },
      ],
      closesOrder: true,
    });

    assert.equal(result.items[0].refundAmount, 1080);
    assert.equal(result.items[1].refundAmount, 720);
    assert.equal(result.refundTotal, 1800);
  });

  it("puts the paise remainder on the last line", () => {
    const result = computeRefund({
      order: {
        subtotal: 1000,
        discount: 100,
        totalAmount: 900,
        lines: [
          { id: "a", price: 333.33, quantity: 1 },
          { id: "b", price: 333.33, quantity: 1 },
          { id: "c", price: 333.34, quantity: 1 },
        ],
      },
      requestItems: [
        { orderLineId: "a", quantity: 1, reason: "changed_mind" },
        { orderLineId: "b", quantity: 1, reason: "changed_mind" },
        { orderLineId: "c", quantity: 1, reason: "changed_mind" },
      ],
      closesOrder: true,
    });

    assert.deepEqual(
      result.items.map((item) => item.allocatedDiscount),
      [33.33, 33.33, 33.34],
    );
    assert.deepEqual(
      result.items.map((item) => item.refundAmount),
      [300, 300, 300],
    );
    assert.equal(result.refundTotal, 900);
  });

  it("keeps the discount share of lines the customer keeps", () => {
    const result = computeRefund({
      order: {
        subtotal: 1000,
        discount: 100,
        totalAmount: 900,
        lines: [
          { id: "a", price: 333.33, quantity: 1 },
          { id: "b", price: 333.33, quantity: 1 },
          { id: "c", price: 333.34, quantity: 1 },
        ],
      },
      requestItems: [{ orderLineId: "a", quantity: 1, reason: "changed_mind" }],
    });

    assert.equal(result.items[0].refundAmount, 300);
  });

  it("handles two requests against the same order line", () => {
    const first = computeRefund({
      order: {
        subtotal: 1000,
        discount: 100,
        totalAmount: 900,
        lines: [{ id: "a", price: 500, quantity: 2 }],
      },
      requestItems: [{ orderLineId: "a", quantity: 1, reason: "size_fit" }],
    });
    const second = computeRefund({
      order: {
        subtotal: 1000,
        discount: 100,
        totalAmount: 900,
        lines: [{ id: "a", price: 500, quantity: 2 }],
      },
      requestItems: [{ orderLineId: "a", quantity: 1, reason: "size_fit" }],
      existingItems: [{ orderLineId: "a", quantity: 1, allocatedDiscount: 50 }],
      closesOrder: true,
    });

    assert.equal(first.items[0].refundAmount, 450);
    assert.equal(second.items[0].refundAmount, 450);
    assert.equal(second.items[0].allocatedDiscount, 50);
  });

  it("refunds gross when there is no coupon", () => {
    const result = computeRefund({
      order: order({ discount: 0 }),
      requestItems: [{ orderLineId: "b", quantity: 1, reason: "other" }],
    });

    assert.equal(result.items[0].refundAmount, 800);
  });

  it("returns zero for a 100% coupon", () => {
    const result = computeRefund({
      order: {
        subtotal: 1000,
        discount: 1000,
        totalAmount: 0,
        lines: [{ id: "a", price: 500, quantity: 1 }],
      },
      requestItems: [{ orderLineId: "a", quantity: 1, reason: "changed_mind" }],
      closesOrder: true,
    });

    assert.equal(result.items[0].allocatedDiscount, 500);
    assert.equal(result.items[0].refundAmount, 0);
    assert.equal(result.refundTotal, 0);
  });

  it("returns zero for a zero subtotal rather than dividing by zero", () => {
    const result = computeRefund({
      order: {
        subtotal: 0,
        discount: 0,
        totalAmount: 0,
        lines: [{ id: "a", price: 0, quantity: 1 }],
      },
      requestItems: [{ orderLineId: "a", quantity: 1, reason: "other" }],
    });

    assert.equal(result.items[0].refundAmount, 0);
    assert.equal(result.refundTotal, 0);
  });
});

describe("shipping reimbursement", () => {
  it("allows reimbursement for a defective item up to the delivery charge", () => {
    assert.equal(
      resolveShippingReimbursement({
        requested: 120,
        reasons: ["defective"],
        deliveryCharge: 120,
      }),
      120,
    );
  });

  it("rejects reimbursement above the delivery charge", () => {
    assert.throws(
      () =>
        resolveShippingReimbursement({
          requested: 121,
          reasons: ["wrong_item"],
          deliveryCharge: 120,
        }),
      /exceeds the delivery charge/,
    );
  });

  it("rejects reimbursement for a non-defective reason", () => {
    assert.throws(
      () =>
        resolveShippingReimbursement({
          requested: 50,
          reasons: ["changed_mind"],
          deliveryCharge: 120,
        }),
      /only allowed for defective or wrong items/,
    );
  });
});

describe("refund cap", () => {
  it("measures the remaining captured amount", () => {
    assert.equal(
      refundableRemaining(order({ totalAmount: 1000, refundedAmount: 600 })),
      400,
    );
  });

  it("rejects a refund above the remaining amount", () => {
    assert.throws(
      () =>
        assertRefundWithinCap(
          order({ totalAmount: 1000, refundedAmount: 600 }),
          500,
        ),
      /remaining captured amount/,
    );
  });

  it("allows a refund that exactly closes the cap", () => {
    assert.doesNotThrow(() =>
      assertRefundWithinCap(
        order({ totalAmount: 1000, refundedAmount: 600 }),
        400,
      ),
    );
  });
});

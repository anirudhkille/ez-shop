import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  blocksOrderDeletion,
  checkReturnEligibility,
  checkReturnQuantity,
  closesOrder,
  deliveredAtOf,
  isOrderOwner,
  isReturnOwner,
  isWithinReturnWindow,
  remainingReturnableQuantity,
  returnedQuantityByLine,
} from "./return.eligibility.js";

const deliveredAt = new Date("2026-11-10T00:00:00.000Z");
const user = "507f1f77bcf86cd799439011";

describe("return eligibility", () => {
  it("accepts a delivered order inside the window", () => {
    const result = checkReturnEligibility(
      { orderStatus: "delivered", deliveredAt, user },
      new Date("2026-12-01T00:00:00.000Z"),
    );

    assert.equal(result.eligible, true);
    assert.equal(result.deliveredAt, deliveredAt);
  });

  it("rejects an order that has not been delivered", () => {
    const result = checkReturnEligibility(
      { orderStatus: "shipped", user },
      new Date("2026-12-01T00:00:00.000Z"),
    );

    assert.equal(result.eligible, false);
    assert.equal(result.code, "ORDER_NOT_DELIVERED");
  });

  it("treats the 30th day as inside the window", () => {
    const exactlyThirtyDays = new Date(
      deliveredAt.getTime() + 30 * 24 * 60 * 60 * 1000,
    );

    assert.equal(isWithinReturnWindow(deliveredAt, exactlyThirtyDays), true);
  });

  it("closes the window one millisecond after the 30th day", () => {
    const tooLate = new Date(
      deliveredAt.getTime() + 30 * 24 * 60 * 60 * 1000 + 1,
    );

    assert.equal(isWithinReturnWindow(deliveredAt, tooLate), false);
  });

  it("falls back to updatedAt for legacy delivered orders", () => {
    const updatedAt = new Date("2026-11-20T00:00:00.000Z");

    assert.equal(
      deliveredAtOf({ orderStatus: "delivered", updatedAt }),
      updatedAt,
    );

    const result = checkReturnEligibility(
      { orderStatus: "delivered", updatedAt, user },
      new Date("2026-12-01T00:00:00.000Z"),
    );

    assert.equal(result.eligible, true);
    assert.equal(result.deliveredAt, updatedAt);
  });

  it("rejects a guest order", () => {
    const result = checkReturnEligibility(
      { orderStatus: "delivered", deliveredAt, user: null },
      new Date("2026-12-01T00:00:00.000Z"),
    );

    assert.equal(result.eligible, false);
    assert.equal(result.code, "GUEST_RETURN_UNSUPPORTED");
  });

  it("rejects an order outside the return window", () => {
    const result = checkReturnEligibility(
      { orderStatus: "delivered", deliveredAt, user },
      new Date("2027-01-01T00:00:00.000Z"),
    );

    assert.equal(result.eligible, false);
    assert.equal(result.code, "RETURN_WINDOW_CLOSED");
  });
});

describe("return ownership", () => {
  it("compares ids whether the user is populated or raw", () => {
    assert.equal(isOrderOwner({ user: { _id: user } }, user), true);
    assert.equal(isOrderOwner({ user }, user), true);
    assert.equal(isReturnOwner(user, user), true);
    assert.equal(isReturnOwner({ _id: user }, user), true);
  });

  it("rejects a different customer", () => {
    assert.equal(isOrderOwner({ user }, "507f1f77bcf86cd799439012"), false);
    assert.equal(isReturnOwner(user, "507f1f77bcf86cd799439012"), false);
  });
});

describe("cumulative returned quantities", () => {
  const returns = [
    {
      status: "received" as const,
      items: [{ orderLineId: "a", quantity: 1 }],
    },
    {
      status: "rejected" as const,
      items: [{ orderLineId: "a", quantity: 1 }],
    },
    {
      status: "cancelled" as const,
      items: [{ orderLineId: "b", quantity: 1 }],
    },
  ];

  it("counts active and refunded returns but releases rejected and cancelled", () => {
    const quantities = returnedQuantityByLine(returns);

    assert.equal(quantities.get("a"), 1);
    assert.equal(quantities.get("b"), undefined);
  });

  it("rejects a quantity beyond the remaining units", () => {
    assert.equal(checkReturnQuantity(2, 1, 2), "RETURN_QUANTITY_EXCEEDED");
    assert.equal(checkReturnQuantity(2, 2, 1), "RETURN_QUANTITY_EXCEEDED");
  });

  it("rejects a non-positive or non-integer quantity", () => {
    assert.equal(checkReturnQuantity(2, 0, 0), "RETURN_QUANTITY_INVALID");
    assert.equal(checkReturnQuantity(2, 0, 1.5), "RETURN_QUANTITY_INVALID");
    assert.equal(checkReturnQuantity(2, 0, 3), "RETURN_QUANTITY_INVALID");
  });

  it("allows a quantity within the line", () => {
    assert.equal(checkReturnQuantity(2, 1, 1), null);
    assert.equal(remainingReturnableQuantity(2, 2), 0);
  });

  it("detects when the current request returns the last units", () => {
    const lines = [
      { orderLineId: "a", quantity: 2 },
      { orderLineId: "b", quantity: 1 },
    ];

    assert.equal(
      closesOrder(lines, new Map([["b", 1]]), [
        { orderLineId: "a", quantity: 2 },
      ]),
      true,
    );
    assert.equal(
      closesOrder(lines, new Map(), [{ orderLineId: "a", quantity: 1 }]),
      false,
    );
  });
});

describe("order deletion guard", () => {
  it("blocks deletion while any return is active", () => {
    assert.equal(blocksOrderDeletion(1), true);
    assert.equal(blocksOrderDeletion(0), false);
  });
});

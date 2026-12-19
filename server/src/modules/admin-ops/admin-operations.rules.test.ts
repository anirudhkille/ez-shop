import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  STALE_CARD_CUTOFF_MINUTES,
  buildAttentionOrderFilter,
  buildStaleCardFilter,
  evaluateOrderStatusTransition,
  getAttentionReasons,
  getStaleCardCutoff,
  isStalePendingCardOrder,
} from "./admin-operations.rules.js";

type FilterShape = {
  paymentType?: string;
  paymentStatus?: string;
  createdAt?: { $lt?: Date };
  $or?: Array<Record<string, unknown>>;
};

describe("order status transitions", () => {
  it("allows forward fulfillment transitions", () => {
    assert.deepEqual(evaluateOrderStatusTransition("processing", "shipped"), {
      allowed: true,
    });
    assert.deepEqual(evaluateOrderStatusTransition("processing", "delivered"), {
      allowed: true,
    });
    assert.deepEqual(evaluateOrderStatusTransition("shipped", "delivered"), {
      allowed: true,
    });
  });

  it("skips same-state writes", () => {
    for (const status of ["processing", "shipped", "delivered"] as const) {
      const result = evaluateOrderStatusTransition(status, status);
      assert.equal(result.allowed, false);
      if (!result.allowed) {
        assert.equal(result.reason, "same_status");
        assert.equal(result.code, "SAME_STATUS");
      }
    }
  });

  it("rejects backward transitions and moves out of delivered", () => {
    for (const [from, to] of [
      ["shipped", "processing"],
      ["delivered", "shipped"],
      ["delivered", "processing"],
    ] as const) {
      const result = evaluateOrderStatusTransition(from, to);
      assert.equal(result.allowed, false);
      if (!result.allowed) {
        assert.equal(result.reason, "invalid_transition");
        assert.equal(result.code, "INVALID_TRANSITION");
      }
    }
  });

  it("rejects an unknown current status", () => {
    const result = evaluateOrderStatusTransition("cancelled", "shipped");
    assert.equal(result.allowed, false);
    if (!result.allowed) {
      assert.equal(result.reason, "invalid_transition");
      assert.match(result.message, /Unknown current order status/);
    }
  });
});

describe("attention order filter", () => {
  const now = new Date("2026-12-19T12:00:00.000Z");
  const expectedCutoff = new Date(
    now.getTime() - STALE_CARD_CUTOFF_MINUTES * 60 * 1000,
  );

  it("uses a 30 minute cutoff", () => {
    assert.equal(STALE_CARD_CUTOFF_MINUTES, 30);
    assert.equal(getStaleCardCutoff(now).getTime(), expectedCutoff.getTime());
  });

  it("builds the stale card query with the cutoff", () => {
    const filter = buildStaleCardFilter(now) as FilterShape;

    assert.equal(filter.paymentType, "card");
    assert.equal(filter.paymentStatus, "pending");
    assert.equal(filter.createdAt?.$lt?.getTime(), expectedCutoff.getTime());
  });

  it("combines stock conflict, failed payment and stale card clauses", () => {
    const filter = buildAttentionOrderFilter(now) as FilterShape;
    assert.ok(Array.isArray(filter.$or));
    assert.equal(filter.$or?.length, 3);
    assert.deepEqual(filter.$or?.[0], { stockConflict: true });
    assert.deepEqual(filter.$or?.[1], { paymentStatus: "failed" });
    assert.deepEqual(filter.$or?.[2], buildStaleCardFilter(now));
  });

  it("treats only old pending card orders as stale", () => {
    assert.equal(
      isStalePendingCardOrder(
        {
          paymentType: "card",
          paymentStatus: "pending",
          createdAt: new Date(expectedCutoff.getTime() - 1),
        },
        now,
      ),
      true,
    );

    // Exactly at the cutoff is not older than the cutoff (`$lt` semantics).
    assert.equal(
      isStalePendingCardOrder(
        {
          paymentType: "card",
          paymentStatus: "pending",
          createdAt: expectedCutoff,
        },
        now,
      ),
      false,
    );

    assert.equal(
      isStalePendingCardOrder(
        {
          paymentType: "card",
          paymentStatus: "paid",
          createdAt: new Date(expectedCutoff.getTime() - 1000),
        },
        now,
      ),
      false,
    );
    assert.equal(
      isStalePendingCardOrder(
        {
          paymentType: "cod",
          paymentStatus: "pending",
          createdAt: new Date(expectedCutoff.getTime() - 1000),
        },
        now,
      ),
      false,
    );
    assert.equal(
      isStalePendingCardOrder(
        { paymentType: "card", paymentStatus: "pending" },
        now,
      ),
      false,
    );
    assert.equal(
      isStalePendingCardOrder(
        {
          paymentType: "card",
          paymentStatus: "pending",
          createdAt: "not-a-date",
        },
        now,
      ),
      false,
    );
  });

  it("reports every applicable attention reason", () => {
    const mixed = getAttentionReasons(
      {
        stockConflict: true,
        paymentStatus: "failed",
        paymentType: "card",
        createdAt: new Date(expectedCutoff.getTime() - 1),
      },
      now,
    );
    assert.deepEqual(mixed, ["stock_conflict", "failed_payment"]);

    const stale = getAttentionReasons(
      {
        paymentStatus: "pending",
        paymentType: "card",
        createdAt: new Date(expectedCutoff.getTime() - 1),
      },
      now,
    );
    assert.deepEqual(stale, ["stale_pending_card"]);
    assert.deepEqual(getAttentionReasons({ paymentStatus: "paid" }, now), []);
  });
});

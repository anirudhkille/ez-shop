import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { computeOrderStats } from "./order.service.js";

describe("order stats", () => {
  it("nets succeeded refunds out of revenue", () => {
    const stats = computeOrderStats(
      {
        paid: { revenue: 10000, refunded: 2500, count: 8 },
        pending: { revenue: 2000, refunded: 0, count: 2 },
        failed: { revenue: 1000, refunded: 0, count: 1 },
      },
      11,
    );

    assert.equal(stats.grossRevenue, 10000);
    assert.equal(stats.refundedRevenue, 2500);
    assert.equal(stats.netRevenue, 7500);
    assert.equal(stats.totalRevenue, 7500);
    assert.equal(stats.totalOrders, 11);
    assert.equal(stats.paidOrders, 8);
    assert.equal(stats.pendingOrders, 2);
    assert.equal(stats.failedOrders, 1);
  });

  it("keeps the totalRevenue compatibility alias equal to net revenue", () => {
    const stats = computeOrderStats(
      { paid: { revenue: 1000, refunded: 1000, count: 1 } },
      1,
    );

    assert.equal(stats.grossRevenue, 1000);
    assert.equal(stats.refundedRevenue, 1000);
    assert.equal(stats.netRevenue, 0);
    assert.equal(stats.totalRevenue, 0);
  });

  it("handles an order set with no paid orders", () => {
    const stats = computeOrderStats(
      { pending: { revenue: 500, refunded: 0, count: 1 } },
      1,
    );

    assert.equal(stats.grossRevenue, 0);
    assert.equal(stats.refundedRevenue, 0);
    assert.equal(stats.netRevenue, 0);
    assert.equal(stats.paidOrders, 0);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canTransition,
  holdsReturnedQuantity,
  isTerminalStatus,
  transitionFields,
} from "./return.status.js";

describe("return status transitions", () => {
  it("lets an admin approve, reject or cancel a requested return", () => {
    assert.equal(canTransition("requested", "approved", "admin"), "allowed");
    assert.equal(canTransition("requested", "rejected", "admin"), "allowed");
    assert.equal(canTransition("requested", "cancelled", "admin"), "allowed");
  });

  it("lets an admin receive or cancel an approved return", () => {
    assert.equal(canTransition("approved", "received", "admin"), "allowed");
    assert.equal(canTransition("approved", "cancelled", "admin"), "allowed");
  });

  it("lets a customer cancel only while requested", () => {
    assert.equal(
      canTransition("requested", "cancelled", "customer"),
      "allowed",
    );
    assert.equal(canTransition("approved", "cancelled", "customer"), "invalid");
    assert.equal(canTransition("received", "cancelled", "customer"), "invalid");
  });

  it("does not let a customer approve or reject", () => {
    assert.equal(canTransition("requested", "approved", "customer"), "invalid");
    assert.equal(canTransition("requested", "rejected", "customer"), "invalid");
  });

  it("keeps received, rejected, refunded and cancelled as terminal gates", () => {
    assert.equal(canTransition("received", "cancelled", "admin"), "invalid");
    assert.equal(canTransition("received", "refunded", "admin"), "invalid");
    assert.equal(canTransition("rejected", "approved", "admin"), "invalid");
    assert.equal(canTransition("refunded", "received", "admin"), "invalid");
    assert.equal(canTransition("cancelled", "requested", "admin"), "invalid");
  });

  it("treats a repeated admin transition as a no-op", () => {
    assert.equal(canTransition("approved", "approved", "admin"), "noop");
    assert.equal(canTransition("received", "received", "admin"), "noop");
    assert.equal(canTransition("rejected", "rejected", "admin"), "noop");
    assert.equal(canTransition("cancelled", "cancelled", "admin"), "noop");
  });

  it("does not treat a repeated customer cancel as a no-op", () => {
    assert.equal(
      canTransition("cancelled", "cancelled", "customer"),
      "invalid",
    );
  });

  it("marks terminal and quantity-holding statuses", () => {
    assert.equal(isTerminalStatus("rejected"), true);
    assert.equal(isTerminalStatus("cancelled"), true);
    assert.equal(isTerminalStatus("refunded"), true);
    assert.equal(isTerminalStatus("requested"), false);
    assert.equal(holdsReturnedQuantity("received"), true);
    assert.equal(holdsReturnedQuantity("cancelled"), false);
  });

  it("sets the timestamp and actor for each transition", () => {
    const now = new Date("2026-12-05T10:00:00.000Z");

    assert.deepEqual(transitionFields("approved", "admin-1", now), {
      approvedAt: now,
      approvedBy: "admin-1",
    });
    assert.deepEqual(transitionFields("rejected", "admin-1", now), {
      rejectedAt: now,
      rejectedBy: "admin-1",
    });
    assert.deepEqual(transitionFields("received", "admin-1", now), {
      receivedAt: now,
      receivedBy: "admin-1",
    });
    assert.deepEqual(transitionFields("cancelled", "user-1", now), {
      cancelledAt: now,
      cancelledBy: "user-1",
    });
    assert.deepEqual(transitionFields("refunded", undefined, now), {
      refundedAt: now,
    });
  });
});

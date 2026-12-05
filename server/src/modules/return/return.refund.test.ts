import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  assertManualRefundInput,
  buildStripeRefundParams,
  isRetryableStripeError,
  isStripeRefundEventType,
  mapStripeRefundStatus,
  nextRefundAttempt,
  refundIdempotencyKey,
  validateRefundRoute,
} from "./return.refund.js";

const cardOrder = {
  paymentType: "card",
  paymentStatus: "paid",
  paymentIntentId: "pi_123",
};
const codOrder = {
  paymentType: "cod",
  paymentStatus: "paid",
  paymentIntentId: null,
};

describe("Stripe refund mapping", () => {
  it("maps Stripe statuses onto the return refund statuses", () => {
    assert.equal(mapStripeRefundStatus("succeeded"), "succeeded");
    assert.equal(mapStripeRefundStatus("pending"), "processing");
    assert.equal(mapStripeRefundStatus("requires_action"), "processing");
    assert.equal(mapStripeRefundStatus("failed"), "failed");
    assert.equal(mapStripeRefundStatus("canceled"), "failed");
    assert.equal(mapStripeRefundStatus("cancelled"), "failed");
    assert.equal(mapStripeRefundStatus(null), "processing");
  });

  it("builds the idempotency key from the return id and attempt", () => {
    assert.equal(
      refundIdempotencyKey("return-1", 2),
      "return-refund:return-1:2",
    );
  });

  it("reuses the attempt after a timeout and increments it after failure", () => {
    assert.equal(nextRefundAttempt(undefined), 1);
    assert.equal(nextRefundAttempt({ attempt: 1, status: "pending" }), 1);
    assert.equal(nextRefundAttempt({ attempt: 1, status: "processing" }), 1);
    assert.equal(nextRefundAttempt({ attempt: 1, status: "failed" }), 2);
  });

  it("builds the Stripe params with paise and metadata", () => {
    const params = buildStripeRefundParams(
      { _id: "return-1", order: "order-1" },
      cardOrder,
      54000,
    );

    assert.deepEqual(params, {
      payment_intent: "pi_123",
      amount: 54000,
      reason: "requested_by_customer",
      metadata: { returnId: "return-1", orderId: "order-1" },
    });
  });

  it("recognises every refund webhook type", () => {
    assert.equal(isStripeRefundEventType("refund.created"), true);
    assert.equal(isStripeRefundEventType("refund.updated"), true);
    assert.equal(isStripeRefundEventType("refund.failed"), true);
    assert.equal(isStripeRefundEventType("charge.refunded"), true);
    assert.equal(isStripeRefundEventType("payment_intent.succeeded"), false);
  });

  it("distinguishes connection errors from definitive failures", () => {
    assert.equal(
      isRetryableStripeError({ type: "StripeConnectionError" }),
      true,
    );
    assert.equal(
      isRetryableStripeError({ type: "StripeInvalidRequestError" }),
      false,
    );
    assert.equal(isRetryableStripeError(new Error("network")), false);
  });
});

describe("refund provider routing", () => {
  it("routes a paid card order to Stripe", () => {
    assert.equal(
      validateRefundRoute({
        order: cardOrder,
        provider: "stripe",
        amount: 540,
      }),
      "stripe",
    );
  });

  it("routes a paid COD order to a manual refund", () => {
    assert.equal(
      validateRefundRoute({
        order: codOrder,
        provider: "manual",
        amount: 540,
        method: "upi",
        reference: "UTR123",
      }),
      "manual",
    );
  });

  it("rejects a manual refund for a card order", () => {
    assert.throws(
      () =>
        validateRefundRoute({
          order: cardOrder,
          provider: "manual",
          amount: 540,
          method: "upi",
          reference: "UTR123",
        }),
      (error: any) => error.code === "REFUND_PROVIDER_MISMATCH",
    );
  });

  it("rejects a Stripe refund for a COD order", () => {
    assert.throws(
      () =>
        validateRefundRoute({
          order: codOrder,
          provider: "stripe",
          amount: 540,
        }),
      (error: any) => error.code === "REFUND_PROVIDER_MISMATCH",
    );
  });

  it("blocks a COD refund until the order is paid", () => {
    assert.throws(
      () =>
        validateRefundRoute({
          order: { ...codOrder, paymentStatus: "pending" },
          provider: "manual",
          amount: 540,
          method: "cash",
        }),
      (error: any) => error.code === "PAYMENT_NOT_PAID",
    );
  });

  it("blocks a card refund without a payment intent", () => {
    assert.throws(
      () =>
        validateRefundRoute({
          order: { ...cardOrder, paymentIntentId: null },
          provider: "stripe",
          amount: 540,
        }),
      (error: any) => error.code === "PAYMENT_REFERENCE_MISSING",
    );
  });

  it("allows a zero refund for either payment type", () => {
    assert.equal(
      validateRefundRoute({
        order: cardOrder,
        provider: "manual",
        amount: 0,
      }),
      "zero",
    );
    assert.equal(
      validateRefundRoute({
        order: codOrder,
        provider: "stripe",
        amount: 0,
      }),
      "zero",
    );
  });
});

describe("manual refund input", () => {
  it("accepts a valid method and reference", () => {
    assert.doesNotThrow(() =>
      assertManualRefundInput({ method: "bank_transfer", reference: "UTR1" }),
    );
    assert.doesNotThrow(() => assertManualRefundInput({ method: "cash" }));
  });

  it("rejects a missing or card method", () => {
    assert.throws(
      () => assertManualRefundInput({}),
      (error: any) => error.code === "VALIDATION_ERROR",
    );
    assert.throws(
      () => assertManualRefundInput({ method: "card" }),
      (error: any) => error.code === "VALIDATION_ERROR",
    );
  });

  it("requires a reference for bank transfer and UPI", () => {
    assert.throws(
      () => assertManualRefundInput({ method: "upi" }),
      (error: any) => error.code === "VALIDATION_ERROR",
    );
    assert.throws(
      () =>
        assertManualRefundInput({ method: "bank_transfer", reference: " " }),
      (error: any) => error.code === "VALIDATION_ERROR",
    );
  });
});

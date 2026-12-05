import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { IReturnItem } from "./return.model.js";
import {
  buildReturnRefundedEmail,
  buildReturnRejectedEmail,
  buildReturnRequestedEmail,
  pickReturnRecipient,
  sendEmailSafely,
} from "./return.email.js";

const item: IReturnItem = {
  orderLineId: "line-1",
  product: "product-1",
  productName: "Cotton Tee",
  quantity: 1,
  orderedQuantity: 2,
  unitPrice: 600,
  grossAmount: 600,
  allocatedDiscount: 60,
  refundAmount: 540,
  condition: "unopened",
  reason: "size_fit",
  photos: [],
  restock: "pending",
};

const record = {
  id: "return-1",
  orderId: "order-1",
  items: [item],
  refundTotal: 540,
  shippingReimbursement: 0,
  adminNotes: "secret admin note",
  refundEvents: [
    {
      at: new Date(),
      source: "stripe_webhook" as const,
      type: "refund.succeeded",
      provider: "stripe" as const,
    },
  ],
};

describe("return email recipient", () => {
  it("prefers the order email", () => {
    assert.equal(
      pickReturnRecipient(
        { email: "order@example.com", user: { email: "user@example.com" } },
        "fallback@example.com",
      ),
      "order@example.com",
    );
  });

  it("falls back to the populated user then the repository lookup", () => {
    assert.equal(
      pickReturnRecipient({ user: { email: "user@example.com" } }),
      "user@example.com",
    );
    assert.equal(
      pickReturnRecipient({}, "fallback@example.com"),
      "fallback@example.com",
    );
    assert.equal(pickReturnRecipient({}), null);
  });
});

describe("return email safety", () => {
  it("never throws when the transport rejects", async () => {
    const sent = await sendEmailSafely(
      { to: "user@example.com", subject: "Test", html: "<p>Hi</p>" },
      () => Promise.reject(new Error("Resend is down")),
    );

    assert.equal(sent, false);
  });

  it("reports a successful send", async () => {
    let payload: unknown;

    const sent = await sendEmailSafely(
      { to: "user@example.com", subject: "Test", html: "<p>Hi</p>" },
      (message) => {
        payload = message;
        return Promise.resolve();
      },
    );

    assert.equal(sent, true);
    assert.deepEqual(payload, {
      to: "user@example.com",
      subject: "Test",
      html: "<p>Hi</p>",
    });
  });
});

describe("return email content", () => {
  it("builds the requested email without admin-only fields", () => {
    const email = buildReturnRequestedEmail({ name: "Anirudh" }, record);

    assert.match(email.html, /Cotton Tee/);
    assert.match(email.html, /540\.00/);
    assert.doesNotMatch(email.html, /secret admin note/);
    assert.doesNotMatch(email.html, /stripe_webhook/);
    assert.match(email.subject, /return-1/);
  });

  it("includes the rejection reason", () => {
    const email = buildReturnRejectedEmail(
      { name: "Anirudh" },
      { ...record, rejectionReason: "Outside the return window" },
    );

    assert.match(email.html, /Outside the return window/);
  });

  it("explains card refund timing without leaking internal fields", () => {
    const email = buildReturnRefundedEmail(
      { name: "Anirudh" },
      {
        ...record,
        refund: {
          provider: "stripe",
          method: "card",
          amount: 540,
          reference: "re_123",
        },
      },
    );

    assert.match(email.html, /5\u201310 business days/);
    assert.doesNotMatch(email.html, /secret admin note/);
  });
});

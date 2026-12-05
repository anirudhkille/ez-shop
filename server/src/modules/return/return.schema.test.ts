import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  assertPhotoLimit,
  assertPhotoUrls,
  assertReturnItemsPresent,
  assertUniqueOrderLines,
  createReturnSchema,
  isReturnPhotoUrl,
  refundReturnSchema,
  returnAdminListQuerySchema,
  returnMyListQuerySchema,
  returnStatusUpdateSchema,
} from "./return.schema.js";

const orderId = "507f1f77bcf86cd799439011";
const lineId = "507f1f77bcf86cd799439012";
const photo = "https://cdn.example.com/returns/abc.jpg";

const item = {
  orderLineId: lineId,
  quantity: 1,
  condition: "unopened" as const,
  reason: "size_fit" as const,
};

describe("return schemas", () => {
  it("accepts a valid create payload", () => {
    const result = createReturnSchema.safeParse({
      orderId,
      items: [{ ...item, photos: [photo] }],
    });

    assert.equal(result.success, true);
  });

  it("rejects invalid ids, quantities and enums", () => {
    assert.equal(
      createReturnSchema.safeParse({ orderId: "bad", items: [item] }).success,
      false,
    );
    assert.equal(
      createReturnSchema.safeParse({
        orderId,
        items: [{ ...item, quantity: 0 }],
      }).success,
      false,
    );
    assert.equal(
      createReturnSchema.safeParse({
        orderId,
        items: [{ ...item, condition: "lost" }],
      }).success,
      false,
    );
    assert.equal(
      createReturnSchema.safeParse({
        orderId,
        items: [{ ...item, reason: "too_big" }],
      }).success,
      false,
    );
  });

  it("enforces the domain-only create rules with their stable codes", () => {
    assert.throws(
      () => assertReturnItemsPresent([]),
      (error: any) => error.code === "RETURN_ITEMS_EMPTY",
    );
    assert.throws(
      () => assertUniqueOrderLines([item, { ...item }]),
      (error: any) => error.code === "RETURN_DUPLICATE_LINE",
    );
  });

  it("caps photos across the whole request at three", () => {
    assert.doesNotThrow(() =>
      assertPhotoLimit([{ photos: [photo] }, { photos: [photo, photo] }, {}]),
    );
    assert.throws(
      () =>
        assertPhotoLimit([
          { photos: [photo, photo] },
          { photos: [photo, photo] },
        ]),
      (error: any) => error.code === "RETURN_PHOTO_LIMIT",
    );
  });

  it("only allows photos from the configured public prefix", () => {
    assert.equal(isReturnPhotoUrl(photo, "https://cdn.example.com"), true);
    assert.equal(
      isReturnPhotoUrl(
        "https://evil.example.com/a.jpg",
        "https://cdn.example.com",
      ),
      false,
    );
    assert.throws(
      () =>
        assertPhotoUrls(
          [{ photos: ["https://evil.example.com/a.jpg"] }],
          "https://cdn.example.com",
        ),
      (error: any) => error.code === "RETURN_PHOTO_INVALID",
    );
  });

  it("requires a rejection reason only when rejecting", () => {
    assert.equal(
      returnStatusUpdateSchema.safeParse({ status: "rejected" }).success,
      false,
    );
    assert.equal(
      returnStatusUpdateSchema.safeParse({
        status: "rejected",
        rejectionReason: "Outside the window",
      }).success,
      true,
    );
    assert.equal(
      returnStatusUpdateSchema.safeParse({
        status: "approved",
        rejectionReason: "Wrong field",
      }).success,
      false,
    );
  });

  it("validates refund methods and references", () => {
    assert.equal(
      refundReturnSchema.safeParse({ provider: "stripe" }).success,
      true,
    );
    assert.equal(
      refundReturnSchema.safeParse({ provider: "manual" }).success,
      false,
    );
    assert.equal(
      refundReturnSchema.safeParse({ provider: "manual", method: "card" })
        .success,
      false,
    );
    assert.equal(
      refundReturnSchema.safeParse({
        provider: "manual",
        method: "upi",
      }).success,
      false,
    );
    assert.equal(
      refundReturnSchema.safeParse({
        provider: "manual",
        method: "upi",
        reference: "UTR123",
      }).success,
      true,
    );
  });

  it("validates list filters and pagination", () => {
    assert.equal(
      returnMyListQuerySchema.safeParse({ page: "2", limit: "5" }).success,
      true,
    );
    assert.equal(
      returnAdminListQuerySchema.safeParse({ status: "requested" }).success,
      true,
    );
    assert.equal(
      returnAdminListQuerySchema.safeParse({ status: "lost" }).success,
      false,
    );
    assert.equal(
      returnAdminListQuerySchema.safeParse({ from: "not-a-date" }).success,
      false,
    );
  });
});

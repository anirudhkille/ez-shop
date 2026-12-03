import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { profileUpdateSchema, resetPasswordSchema } from "./user.schema.js";

describe("user schemas", () => {
  it("requires a token and a strong new password for reset", () => {
    assert.equal(
      resetPasswordSchema.safeParse({
        token: "reset-token",
        newPassword: "NewPassword123",
      }).success,
      true,
    );
    assert.equal(
      resetPasswordSchema.safeParse({ token: "reset-token" }).success,
      false,
    );
    assert.equal(
      resetPasswordSchema.safeParse({
        token: "reset-token",
        newPassword: "short",
      }).success,
      false,
    );
  });

  it("only accepts digits and dialling punctuation for a profile phone", () => {
    assert.equal(
      profileUpdateSchema.safeParse({ phone: "+91 98765 43210" }).success,
      true,
    );
    assert.equal(
      profileUpdateSchema.safeParse({ phone: "98765abc" }).success,
      false,
    );
    assert.equal(
      profileUpdateSchema.safeParse({ phone: "12345" }).success,
      false,
    );
  });
});

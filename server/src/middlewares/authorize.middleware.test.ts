import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { NextFunction, Request, Response } from "express";

import { authorize } from "./authorize.middleware.js";

const runAuthorize = (roles: string[], user: unknown) => {
  const nextCalls: string[] = [];
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };

  authorize(roles)(
    { user } as Request,
    res as unknown as Response,
    (() => nextCalls.push("next")) as NextFunction,
  );

  return { statusCode: res.statusCode, body: res.body, nextCalls };
};

describe("authorize middleware", () => {
  it("allows an active account whose role is permitted", () => {
    const result = runAuthorize(["Admin"], {
      role: "Admin",
      isActive: true,
    });
    assert.deepEqual(result.nextCalls, ["next"]);
    assert.equal(result.statusCode, 200);
  });

  it("rejects missing, wrong-role and inactive accounts", () => {
    for (const user of [
      undefined,
      { role: "User", isActive: true },
      { role: "Admin", isActive: false },
      { role: "Admin", status: "suspended" },
    ]) {
      const result = runAuthorize(["Admin"], user);
      assert.deepEqual(result.nextCalls, []);
      assert.equal(result.statusCode, 403);
    }
  });
});

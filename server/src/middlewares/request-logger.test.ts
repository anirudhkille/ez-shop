import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isHealthPath,
  resolveRequestId,
  sanitizeRequestId,
  shouldSkipRequestLog,
} from "./request-logger.js";
import { resolveRequestTimeoutMs } from "./request-timeout.js";

describe("request id helpers", () => {
  it("accepts safe request ids and rejects header injection", () => {
    assert.equal(sanitizeRequestId("abc-123_XYZ.1:2"), "abc-123_XYZ.1:2");
    assert.equal(sanitizeRequestId("bad value"), null);
    assert.equal(sanitizeRequestId("abc\r\nX-Injected: 1"), null);
    assert.equal(sanitizeRequestId("a".repeat(129)), null);
    assert.equal(sanitizeRequestId(["ok-id"]), "ok-id");
    assert.equal(sanitizeRequestId(undefined), null);
  });

  it("generates a fresh id when the incoming one is missing or invalid", () => {
    const generated = resolveRequestId(undefined);
    const second = resolveRequestId("bad value");

    assert.ok(generated.length > 0);
    assert.notEqual(generated, second);
  });
});

describe("health log skipping", () => {
  it("skips all health probe paths", () => {
    assert.equal(isHealthPath("/api/health"), true);
    assert.equal(isHealthPath("/api/health/live"), true);
    assert.equal(isHealthPath("/api/health/ready"), true);
    assert.equal(shouldSkipRequestLog("/api/health"), true);
    assert.equal(shouldSkipRequestLog("/api/orders"), false);
  });
});

describe("resolveRequestTimeoutMs", () => {
  it("uses 60s by default and honors valid overrides", () => {
    assert.equal(resolveRequestTimeoutMs({}), 60_000);
    assert.equal(
      resolveRequestTimeoutMs({ REQUEST_TIMEOUT_MS: "15000" }),
      15_000,
    );
    assert.equal(resolveRequestTimeoutMs({ REQUEST_TIMEOUT_MS: "0" }), 60_000);
    assert.equal(
      resolveRequestTimeoutMs({ REQUEST_TIMEOUT_MS: "abc" }),
      60_000,
    );
  });
});

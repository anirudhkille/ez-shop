import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { verifyInternalJobSecret } from "./outbox.secret.js";

describe("verifyInternalJobSecret", () => {
  it("fails closed when the server secret is not configured", () => {
    assert.equal(
      verifyInternalJobSecret("anything", undefined),
      "not_configured",
    );
    assert.equal(verifyInternalJobSecret("anything", ""), "not_configured");
    assert.equal(verifyInternalJobSecret("anything", "   "), "not_configured");
  });

  it("reports a missing header", () => {
    assert.equal(verifyInternalJobSecret(undefined, "secret"), "missing");
    assert.equal(verifyInternalJobSecret(null, "secret"), "missing");
    assert.equal(verifyInternalJobSecret("", "secret"), "missing");
  });

  it("rejects duplicate header arrays", () => {
    assert.equal(
      verifyInternalJobSecret(["secret", "secret"], "secret"),
      "invalid",
    );
  });

  it("accepts the exact secret", () => {
    assert.equal(verifyInternalJobSecret("top-secret", "top-secret"), "ok");
  });

  it("rejects wrong secrets including different lengths", () => {
    assert.equal(verifyInternalJobSecret("wrong", "top-secret"), "invalid");
    assert.equal(
      verifyInternalJobSecret("top-secret-but-longer", "top-secret"),
      "invalid",
    );
  });
});

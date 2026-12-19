import assert from "node:assert/strict";
import { describe, it } from "node:test";
import jwt from "jsonwebtoken";

import {
  createAccessToken,
  createRefreshToken,
  isTokenVersionCurrent,
  TokenVerificationError,
  validateTokenClaims,
  verifyToken,
  type TokenConfig,
} from "./token.js";

const baseConfig = (): TokenConfig => ({
  accessSecret: "access-secret-for-tests",
  refreshSecret: "refresh-secret-for-tests",
  issuer: "ez-shop-test",
  audience: "ez-shop-api-test",
  legacyCompat: true,
});

const subject = {
  _id: "507f1f77bcf86cd799439011",
  role: "User",
  tokenVersion: 2,
};

const createdAt = (token: string) =>
  jwt.decode(token, { complete: true }) as {
    header: { alg: string };
    payload: Record<string, unknown>;
  };

const expectReason = (fn: () => unknown, reason: string) => {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof TokenVerificationError);
    assert.equal(error.reason, reason);
    return true;
  });
};

describe("token claims", () => {
  it("signs HS256 tokens with issuer, audience, type and tokenVersion", () => {
    const config = baseConfig();
    const access = createAccessToken(subject, config);
    const decoded = createdAt(access);

    assert.equal(decoded.header.alg, "HS256");
    assert.equal(decoded.payload.type, "access");

    const claims = verifyToken(access, config, "access");
    assert.equal(claims._id, subject._id);
    assert.equal(claims.role, "User");
    assert.equal(claims.tokenVersion, 2);
    assert.equal(claims.type, "access");
    assert.equal(claims.legacy, false);
    assert.equal(claims.iss, config.issuer);
    assert.equal(claims.aud, config.audience);
  });

  it("distinguishes access and refresh tokens even with the same secret", () => {
    const shared: TokenConfig = {
      ...baseConfig(),
      accessSecret: "same-secret",
      refreshSecret: "same-secret",
    };
    const refresh = createRefreshToken(subject, shared);

    expectReason(() => verifyToken(refresh, shared, "access"), "invalid_type");
  });

  it("rejects a token signed with another secret", () => {
    const config = baseConfig();
    const access = createAccessToken(subject, config);
    const other: TokenConfig = { ...config, accessSecret: "other-secret" };

    expectReason(() => verifyToken(access, other, "access"), "invalid_token");
  });

  it("rejects tokens using another HMAC algorithm", () => {
    const config = baseConfig();
    const token = jwt.sign(
      {
        _id: subject._id,
        role: "User",
        tokenVersion: 1,
        type: "access",
      },
      config.accessSecret,
      {
        algorithm: "HS512",
        expiresIn: "15m",
        issuer: config.issuer,
        audience: config.audience,
      },
    );

    expectReason(() => verifyToken(token, config, "access"), "invalid_token");
  });

  it("accepts legacy tokens without hardening claims when compat is on", () => {
    const config = baseConfig();
    const legacy = jwt.sign(
      { _id: subject._id, role: "Admin" },
      config.accessSecret,
      { expiresIn: "15m" },
    );

    const claims = verifyToken(legacy, config, "access");
    assert.equal(claims.legacy, true);
    assert.equal(claims.tokenVersion, 0);
    assert.equal(claims.role, "Admin");
  });

  it("rejects legacy tokens when compat is disabled", () => {
    const config = { ...baseConfig(), legacyCompat: false };
    const legacy = jwt.sign(
      { _id: subject._id, role: "Admin" },
      config.accessSecret,
      { expiresIn: "15m" },
    );

    expectReason(() => verifyToken(legacy, config, "access"), "invalid_issuer");
  });

  it("rejects mismatched issuer, audience and type claims", () => {
    const config = baseConfig();
    const make = (overrides: Record<string, unknown>) =>
      jwt.sign(
        {
          _id: subject._id,
          role: "User",
          tokenVersion: 0,
          type: "access",
          iss: config.issuer,
          aud: config.audience,
          ...overrides,
        },
        config.accessSecret,
        { expiresIn: "15m", algorithm: "HS256" },
      );

    expectReason(
      () => verifyToken(make({ iss: "someone-else" }), config, "access"),
      "invalid_issuer",
    );
    expectReason(
      () => verifyToken(make({ aud: "another-api" }), config, "access"),
      "invalid_audience",
    );
    expectReason(
      () => verifyToken(make({ type: "refresh" }), config, "access"),
      "invalid_type",
    );
  });

  it("rejects malformed identity and tokenVersion claims", () => {
    const config = baseConfig();
    const make = (overrides: Record<string, unknown>) =>
      jwt.sign(
        {
          _id: subject._id,
          role: "User",
          tokenVersion: 0,
          type: "access",
          iss: config.issuer,
          aud: config.audience,
          ...overrides,
        },
        config.accessSecret,
        { expiresIn: "15m" },
      );

    expectReason(
      () => verifyToken(make({ _id: "" }), config, "access"),
      "missing_id",
    );
    expectReason(
      () => verifyToken(make({ role: "" }), config, "access"),
      "missing_role",
    );
    expectReason(
      () => verifyToken(make({ tokenVersion: -1 }), config, "access"),
      "invalid_token_version",
    );
    expectReason(
      () => verifyToken(make({ tokenVersion: "1" }), config, "access"),
      "invalid_token_version",
    );
  });

  it("rejects expired tokens and over-long token lifetimes", () => {
    const config = baseConfig();
    const basePayload = {
      _id: subject._id,
      role: "User",
      tokenVersion: 0,
      type: "access",
      iss: config.issuer,
      aud: config.audience,
    };

    const expired = jwt.sign(basePayload, config.accessSecret, {
      expiresIn: "-1s",
    });
    expectReason(() => verifyToken(expired, config, "access"), "expired");

    const longLived = jwt.sign(basePayload, config.accessSecret, {
      algorithm: "HS256",
      expiresIn: "2h",
    });
    expectReason(
      () => verifyToken(longLived, config, "access"),
      "lifetime_too_long",
    );

    const noExpiry = jwt.sign(basePayload, config.accessSecret, {
      algorithm: "HS256",
    });
    expectReason(
      () => verifyToken(noExpiry, config, "access"),
      "missing_expiry",
    );
  });

  it("checks tokenVersion against the database account version", () => {
    assert.equal(isTokenVersionCurrent(0, 0), true);
    assert.equal(isTokenVersionCurrent(undefined, undefined), true);
    assert.equal(isTokenVersionCurrent(undefined, 0), true);
    assert.equal(isTokenVersionCurrent(1, 0), false);
    assert.equal(isTokenVersionCurrent(2, 2), true);
  });

  it("validateTokenClaims rejects non-object payloads", () => {
    expectReason(
      () =>
        validateTokenClaims("not-a-payload", {
          type: "access",
          issuer: "i",
          audience: "a",
          legacyCompat: true,
          maxLifetimeSeconds: 60,
          nowSeconds: 1,
        }),
      "invalid_token",
    );
  });
});

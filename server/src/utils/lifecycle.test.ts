import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createGracefulShutdown,
  resolveHttpTimeouts,
  resolveTrustProxy,
  type HttpServerLike,
} from "./lifecycle.js";

const silentLogger = {
  info: () => {},
  error: () => {},
  warn: () => {},
};

describe("resolveHttpTimeouts", () => {
  it("keeps keepAlive above a typical proxy idle timeout", () => {
    const timeouts = resolveHttpTimeouts({});

    assert.equal(timeouts.keepAliveTimeout, 65_000);
    assert.equal(timeouts.headersTimeout, 66_000);
    assert.ok(timeouts.headersTimeout > timeouts.keepAliveTimeout);
    assert.equal(timeouts.requestTimeout, 120_000);
    assert.equal(timeouts.maxRequestsPerSocket, 1000);
  });

  it("forces headersTimeout to stay above keepAliveTimeout", () => {
    const timeouts = resolveHttpTimeouts({
      HTTP_KEEP_ALIVE_TIMEOUT_MS: "70000",
      HTTP_HEADERS_TIMEOUT_MS: "50000",
    });

    assert.equal(timeouts.keepAliveTimeout, 70_000);
    assert.equal(timeouts.headersTimeout, 71_000);
  });

  it("reads valid env overrides and ignores invalid values", () => {
    const timeouts = resolveHttpTimeouts({
      HTTP_REQUEST_TIMEOUT_MS: "90000",
      HTTP_MAX_REQUESTS_PER_SOCKET: "250",
      HTTP_KEEP_ALIVE_TIMEOUT_MS: "not-a-number",
    });

    assert.equal(timeouts.requestTimeout, 90_000);
    assert.equal(timeouts.maxRequestsPerSocket, 250);
    assert.equal(timeouts.keepAliveTimeout, 65_000);
  });
});

describe("resolveTrustProxy", () => {
  it("trusts one Render proxy hop in production", () => {
    assert.equal(resolveTrustProxy({ NODE_ENV: "production" }), 1);
    assert.equal(resolveTrustProxy({ RENDER: "true" }), 1);
  });

  it("does not trust forwarded headers by default in development", () => {
    assert.equal(resolveTrustProxy({ NODE_ENV: "development" }), false);
  });

  it("honors explicit hop counts and opt-out", () => {
    assert.equal(resolveTrustProxy({ TRUST_PROXY: "2" }), 2);
    assert.equal(resolveTrustProxy({ TRUST_PROXY: "true" }), true);
    assert.equal(
      resolveTrustProxy({ NODE_ENV: "production", TRUST_PROXY: "false" }),
      false,
    );
    assert.equal(
      resolveTrustProxy({ NODE_ENV: "production", TRUST_PROXY: "nope" }),
      1,
    );
  });
});

describe("createGracefulShutdown", () => {
  it("closes the server and resources once and exits", async () => {
    const calls: string[] = [];
    let idleClosed = false;
    const server: HttpServerLike = {
      close: (callback) => {
        calls.push("server.close");
        callback?.();
      },
      closeIdleConnections: () => {
        idleClosed = true;
      },
    };
    const shutdown = createGracefulShutdown({
      server,
      closeDatabase: () => {
        calls.push("db.close");
      },
      closeRedis: () => {
        calls.push("redis.close");
      },
      onShutdownStart: () => calls.push("unready"),
      exit: (code) => calls.push(`exit:${code}`),
      timeoutMs: 50,
      logger: silentLogger,
    });

    const first = shutdown("SIGTERM", 0);
    const second = shutdown("SIGTERM", 0);
    assert.equal(first, second);
    await first;

    assert.equal(idleClosed, true);
    assert.equal(calls.filter((call) => call === "exit:0").length, 1);
    assert.deepEqual(calls, [
      "unready",
      "server.close",
      "db.close",
      "redis.close",
      "exit:0",
    ]);
  });

  it("forces open connections closed after the timeout", async () => {
    let allClosed = false;
    let exitCode: number | undefined;
    const server: HttpServerLike = {
      close: () => {
        // Never calls back, simulating a lingering request.
      },
      closeIdleConnections: () => {},
      closeAllConnections: () => {
        allClosed = true;
      },
    };
    const shutdown = createGracefulShutdown({
      server,
      exit: (code) => {
        exitCode = code;
      },
      timeoutMs: 5,
      logger: silentLogger,
    });

    await shutdown("uncaughtException", 1);

    assert.equal(allClosed, true);
    assert.equal(exitCode, 1);
  });
});

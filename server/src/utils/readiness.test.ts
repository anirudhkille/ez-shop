import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildDatabaseHealth,
  describeDatabaseState,
  getAppVersion,
  isDatabaseConnected,
  isServerReady,
  resetAppReady,
  setAppReady,
} from "./readiness.js";

describe("readiness helpers", () => {
  it("describes mongoose connection states", () => {
    assert.equal(describeDatabaseState(0), "disconnected");
    assert.equal(describeDatabaseState(1), "connected");
    assert.equal(describeDatabaseState(2), "connecting");
    assert.equal(describeDatabaseState(3), "disconnecting");
    assert.equal(describeDatabaseState(99), "unknown");
  });

  it("reports readiness only when the app is ready and the database is connected", () => {
    resetAppReady();
    assert.equal(isServerReady(1), false);

    setAppReady(true);
    assert.equal(isServerReady(1), true);
    assert.equal(isServerReady(0), false);
    resetAppReady();
  });

  it("builds database health and version metadata", () => {
    assert.deepEqual(buildDatabaseHealth(1), {
      state: "connected",
      readyState: 1,
      connected: true,
    });
    assert.equal(isDatabaseConnected(1), true);
    assert.equal(getAppVersion({ APP_VERSION: "2.3.4" }), "2.3.4");
    assert.equal(getAppVersion({}), "1.0.0");
  });
});

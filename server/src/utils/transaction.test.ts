import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  helloSupportsTransactions,
  parseTransactionMode,
  resetTransactionSupportCache,
  runInTransaction,
} from "./transaction.js";

const originalMode = process.env.MONGO_TRANSACTIONS;

afterEach(() => {
  if (originalMode === undefined) {
    delete process.env.MONGO_TRANSACTIONS;
  } else {
    process.env.MONGO_TRANSACTIONS = originalMode;
  }
  resetTransactionSupportCache();
});

describe("parseTransactionMode", () => {
  it("defaults to auto when unset or unrecognised", () => {
    assert.equal(parseTransactionMode(undefined), "auto");
    assert.equal(parseTransactionMode(""), "auto");
    assert.equal(parseTransactionMode("auto"), "auto");
    assert.equal(parseTransactionMode("maybe"), "auto");
  });

  it("recognises explicit disable/rollback switches", () => {
    for (const value of [
      "off",
      "OFF",
      "0",
      "false",
      "disable",
      "disabled",
      "rollback",
    ]) {
      assert.equal(parseTransactionMode(value), "disabled");
    }
  });

  it("recognises force-enable switches", () => {
    for (const value of [
      "on",
      "ON",
      "1",
      "true",
      "enable",
      "enabled",
      "force",
    ]) {
      assert.equal(parseTransactionMode(value), "enabled");
    }
  });
});

describe("helloSupportsTransactions", () => {
  it("accepts a replica set with a name", () => {
    assert.equal(helloSupportsTransactions({ setName: "atlas-rs0" }), true);
  });

  it("accepts a sharded mongos", () => {
    assert.equal(helloSupportsTransactions({ msg: "isdbgrid" }), true);
  });

  it("rejects a standalone mongod", () => {
    assert.equal(
      helloSupportsTransactions({ host: "localhost", isWritablePrimary: true }),
      false,
    );
  });

  it("rejects missing or malformed hello responses", () => {
    assert.equal(helloSupportsTransactions(null), false);
    assert.equal(helloSupportsTransactions(undefined), false);
    assert.equal(helloSupportsTransactions("standalone"), false);
    assert.equal(helloSupportsTransactions({ setName: "" }), false);
    assert.equal(helloSupportsTransactions({ msg: "isdbgrid " }), false);
  });
});

describe("runInTransaction fallback", () => {
  it("runs the callback with a null session when transactions are disabled", async () => {
    process.env.MONGO_TRANSACTIONS = "off";

    let seenSession: unknown = "not-called";
    const result = await runInTransaction((session) => {
      seenSession = session;
      return Promise.resolve(42);
    });

    assert.equal(seenSession, null);
    assert.equal(result, 42);
  });

  it("propagates callback errors on the non-transactional path", async () => {
    process.env.MONGO_TRANSACTIONS = "rollback";

    await assert.rejects(
      () => runInTransaction(() => Promise.reject(new Error("write failed"))),
      /write failed/,
    );
  });
});

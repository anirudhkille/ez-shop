import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CRITICAL_INDEX_SPECS,
  ensureCriticalIndexes,
  findDuplicateIndexSpecs,
  indexKeySignature,
  type CriticalIndexSpec,
  type IndexConnection,
} from "./indexes.js";

describe("critical index specs", () => {
  it("have no duplicate collection/key definitions", () => {
    assert.deepEqual(findDuplicateIndexSpecs(CRITICAL_INDEX_SPECS), []);
  });

  it("have unique index names", () => {
    const names = CRITICAL_INDEX_SPECS.map((spec) => spec.options.name);

    assert.equal(new Set(names).size, names.length);
  });

  it("include the missing order, return request and review query paths", () => {
    const orderKeys = CRITICAL_INDEX_SPECS.filter(
      (spec) => spec.collection === "orders",
    ).map((spec) => indexKeySignature(spec.keys));
    const returnSpec = CRITICAL_INDEX_SPECS.find(
      (spec) => spec.collection === "returnrequests",
    );
    const reviewKeys = CRITICAL_INDEX_SPECS.filter(
      (spec) => spec.collection === "reviews",
    ).map((spec) => indexKeySignature(spec.keys));

    assert.ok(orderKeys.includes("user:1,createdAt:-1"));
    assert.ok(orderKeys.includes("paymentStatus:1,paymentType:1,createdAt:-1"));
    assert.ok(orderKeys.includes("orderStatus:1,createdAt:-1"));
    assert.ok(orderKeys.includes("products.product:1"));
    assert.ok(orderKeys.includes("sessionId:1"));
    assert.ok(returnSpec);
    assert.equal(indexKeySignature(returnSpec.keys), "order:1,status:1");
    assert.ok(reviewKeys.includes("user:1,createdAt:-1"));
  });

  it("do not reference fields that do not exist on the models", () => {
    const serialized = JSON.stringify(CRITICAL_INDEX_SPECS);

    assert.equal(serialized.includes("stripeSessionId"), false);

    const reviewSpecs = CRITICAL_INDEX_SPECS.filter(
      (spec) => spec.collection === "reviews",
    );

    assert.equal(
      reviewSpecs.some((spec) => "status" in spec.keys),
      false,
    );
  });

  it("detects duplicate specs when checking custom definitions", () => {
    const duplicate: CriticalIndexSpec[] = [
      { collection: "x", keys: { a: 1 }, options: { name: "a" } },
      { collection: "x", keys: { a: 1 }, options: { name: "b" } },
    ];

    assert.equal(findDuplicateIndexSpecs(duplicate).length, 1);
  });
});

describe("ensureCriticalIndexes", () => {
  it("applies every index and logs failures per index without throwing", async () => {
    const calls: string[] = [];
    const warnings: Record<string, unknown>[] = [];
    const specs: CriticalIndexSpec[] = [
      { collection: "orders", keys: { a: 1 }, options: { name: "a" } },
      { collection: "orders", keys: { b: 1 }, options: { name: "b" } },
      { collection: "orders", keys: { c: 1 }, options: { name: "c" } },
    ];
    const connection: IndexConnection = {
      collection: () => ({
        createIndex: (_keys, options) => {
          const name = options?.name ?? "";
          calls.push(name);

          if (name === "b") {
            return Promise.reject(new Error("index b failed"));
          }

          return Promise.resolve(name);
        },
      }),
    };

    const result = await ensureCriticalIndexes(specs, connection, {
      warn: (object) => {
        warnings.push(object as Record<string, unknown>);
      },
    });

    assert.deepEqual(calls, ["a", "b", "c"]);
    assert.deepEqual(result.ensured, ["a", "c"]);
    assert.deepEqual(result.failed, [{ name: "b", error: "index b failed" }]);
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0]?.index, "b");
    assert.equal(warnings[0]?.collection, "orders");
  });
});

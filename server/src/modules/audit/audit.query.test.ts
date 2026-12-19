import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AUDIT_DEFAULT_LIMIT,
  AUDIT_MAX_LIMIT,
  AUDIT_MAX_METADATA_ARRAY,
  AUDIT_MAX_METADATA_STRING,
  buildAuditFilter,
  normalizeAuditPagination,
  parseAuditDateBoundary,
  sanitizeAuditMetadata,
  truncateAuditField,
} from "./audit.query.js";

type FilterShape = {
  action?: string;
  entityType?: string;
  entityId?: string;
  createdAt?: { $gte?: Date; $lte?: Date };
  $or?: Array<Record<string, unknown>>;
};

describe("audit pagination", () => {
  it("uses defaults when inputs are missing or invalid", () => {
    assert.deepEqual(normalizeAuditPagination(), {
      page: 1,
      limit: AUDIT_DEFAULT_LIMIT,
      skip: 0,
    });
    assert.deepEqual(normalizeAuditPagination({ page: 0, limit: -5 }), {
      page: 1,
      limit: AUDIT_DEFAULT_LIMIT,
      skip: 0,
    });
  });

  it("computes skip and clamps over-limit requests", () => {
    assert.deepEqual(normalizeAuditPagination({ page: 3, limit: 20 }), {
      page: 3,
      limit: 20,
      skip: 40,
    });
    assert.deepEqual(normalizeAuditPagination({ page: "2", limit: "500" }), {
      page: 2,
      limit: AUDIT_MAX_LIMIT,
      skip: AUDIT_MAX_LIMIT,
    });
  });
});

describe("audit query filter", () => {
  it("returns an empty filter for empty input", () => {
    assert.deepEqual(buildAuditFilter(), {});
    assert.deepEqual(
      buildAuditFilter({ action: "  ", actor: "", from: " " }),
      {},
    );
  });

  it("matches exact action, entity type and entity id", () => {
    const filter = buildAuditFilter({
      action: " order.status.updated ",
      entityType: " order ",
      entityId: " 507f191e810c19729de860ea ",
    }) as FilterShape;

    assert.deepEqual(filter, {
      action: "order.status.updated",
      entityType: "order",
      entityId: "507f191e810c19729de860ea",
    });
  });

  it("matches actor email case-insensitively or by object id", () => {
    const byEmail = buildAuditFilter({
      actor: " Admin@Example.com ",
    }) as FilterShape;
    assert.deepEqual(byEmail, {
      $or: [{ "actor.email": "admin@example.com" }],
    });

    const id = "507f191e810c19729de860ea";
    const byId = buildAuditFilter({ actor: id }) as FilterShape;
    assert.deepEqual(byId, {
      $or: [{ "actor.email": id }, { "actor.id": id }],
    });
  });

  it("covers full UTC days for date-only boundaries", () => {
    const start = parseAuditDateBoundary("2026-12-19", "start");
    const end = parseAuditDateBoundary("2026-12-19", "end");
    assert.equal(start?.toISOString(), "2026-12-19T00:00:00.000Z");
    assert.equal(end?.toISOString(), "2026-12-19T23:59:59.999Z");

    const filter = buildAuditFilter({
      from: "2026-12-01",
      to: "2026-12-19",
    }) as FilterShape;
    assert.equal(
      filter.createdAt?.$gte?.toISOString(),
      "2026-12-01T00:00:00.000Z",
    );
    assert.equal(
      filter.createdAt?.$lte?.toISOString(),
      "2026-12-19T23:59:59.999Z",
    );
  });

  it("keeps explicit timestamps and ignores invalid dates", () => {
    const filter = buildAuditFilter({
      from: "2026-12-19T10:00:00.000Z",
      to: "not-a-date",
    }) as FilterShape;

    assert.equal(
      filter.createdAt?.$gte?.toISOString(),
      "2026-12-19T10:00:00.000Z",
    );
    assert.equal(filter.createdAt?.$lte, undefined);
    assert.equal(parseAuditDateBoundary("not-a-date", "start"), undefined);
  });
});

describe("audit metadata sanitization", () => {
  it("strips secret-looking keys at any depth", () => {
    const sanitized = sanitizeAuditMetadata({
      orderId: "507f191e810c19729de860ea",
      password: "secret",
      nested: {
        accessToken: "abc",
        cardNumber: "4242",
        safe: "kept",
      },
      headers: { authorization: "Bearer x", cookie: "a=b" },
    });

    assert.deepEqual(sanitized, {
      orderId: "507f191e810c19729de860ea",
      nested: { safe: "kept" },
      headers: {},
    });
  });

  it("normalizes dates and truncates long strings/arrays", () => {
    const long = "x".repeat(AUDIT_MAX_METADATA_STRING + 50);
    const array = Array.from(
      { length: AUDIT_MAX_METADATA_ARRAY + 10 },
      (_, index) => index,
    );
    const sanitized = sanitizeAuditMetadata({
      at: new Date("2026-12-19T12:00:00.000Z"),
      long,
      array,
      badNumber: Number.NaN,
    });

    assert.equal(sanitized.at, "2026-12-19T12:00:00.000Z");
    assert.equal(
      (sanitized.long as string).length,
      AUDIT_MAX_METADATA_STRING + 1,
    );
    assert.ok((sanitized.long as string).endsWith("…"));
    assert.equal(
      (sanitized.array as unknown[]).length,
      AUDIT_MAX_METADATA_ARRAY,
    );
    assert.equal(sanitized.badNumber, null);
  });

  it("handles circular references and non-object input", () => {
    const circular: Record<string, unknown> = { ok: true };
    circular.self = circular;

    assert.deepEqual(sanitizeAuditMetadata(circular), {
      ok: true,
      self: "[Circular]",
    });
    assert.deepEqual(sanitizeAuditMetadata("nope"), {});
    assert.deepEqual(sanitizeAuditMetadata([1, 2]), {});
    assert.deepEqual(sanitizeAuditMetadata(null), {});
  });

  it("truncates field strings", () => {
    assert.equal(truncateAuditField("  hello  ", 10), "hello");
    assert.equal(truncateAuditField("abcdef", 3), "abc");
  });
});

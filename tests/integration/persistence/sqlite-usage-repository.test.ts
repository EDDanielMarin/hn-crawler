import { beforeEach, describe, expect, it } from "vitest";
import type { Database } from "better-sqlite3";
import type { NewUsageRecord } from "../../../src/domain/usage.js";
import { openDatabase } from "../../../src/infrastructure/persistence/database.js";
import { SqliteUsageRepository } from "../../../src/infrastructure/persistence/sqlite-usage-repository.js";

const success: NewUsageRecord = {
  requestedAt: "2026-12-06T12:00:00.000Z",
  filter: "long-titles",
  interface: "api",
  outcome: "success",
  errorCode: null,
  entriesReturned: 18,
  durationMs: 12.5,
  dataSource: "cache",
  forcedRefresh: false,
};

const rejected: NewUsageRecord = {
  requestedAt: "2026-12-06T12:00:01.000Z",
  filter: "foo",
  interface: "cli",
  outcome: "error",
  errorCode: "INVALID_FILTER",
  entriesReturned: null,
  durationMs: 0.4,
  dataSource: null,
  forcedRefresh: true,
};

interface UsageRow {
  requested_at: string;
  filter: string;
  interface: string;
  outcome: string;
  error_code: string | null;
  entries_returned: number | null;
  duration_ms: number;
  data_source: string | null;
  forced_refresh: number;
}

describe("SqliteUsageRepository.record", () => {
  let db: Database;
  let repository: SqliteUsageRepository;

  const rows = (): UsageRow[] =>
    db.prepare<[], UsageRow>("SELECT * FROM usage_events ORDER BY id").all();

  beforeEach(() => {
    db = openDatabase(":memory:");
    repository = new SqliteUsageRepository(db);
  });

  it("persists every field of a successful request", () => {
    repository.record(success);

    expect(rows()).toEqual([
      expect.objectContaining({
        requested_at: "2026-12-06T12:00:00.000Z",
        filter: "long-titles",
        interface: "api",
        outcome: "success",
        error_code: null,
        entries_returned: 18,
        duration_ms: 12.5,
        data_source: "cache",
        forced_refresh: 0,
      }),
    ]);
  });

  it("persists failed requests with nullable fields and the raw filter", () => {
    repository.record(rejected);

    expect(rows()).toEqual([
      expect.objectContaining({
        filter: "foo",
        outcome: "error",
        error_code: "INVALID_FILTER",
        entries_returned: null,
        data_source: null,
        forced_refresh: 1,
      }),
    ]);
  });
});

describe("SqliteUsageRepository reads", () => {
  let repository: SqliteUsageRepository;

  const record = (overrides: Partial<NewUsageRecord>): void => {
    repository.record({ ...success, ...overrides });
  };

  beforeEach(() => {
    repository = new SqliteUsageRepository(openDatabase(":memory:"));
  });

  it("recent() returns records newest first, capped by limit, mapped to camelCase", () => {
    record({ requestedAt: "2026-12-06T12:00:00.000Z", filter: "none" });
    record({ requestedAt: "2026-12-06T12:00:01.000Z", filter: "long-titles" });
    repository.record(rejected);

    const recent = repository.recent(2);

    expect(recent).toHaveLength(2);
    expect(recent[0]).toEqual({ id: 3, ...rejected });
    expect(recent[1]).toMatchObject({ id: 2, filter: "long-titles", forcedRefresh: false });
  });

  it("summary() aggregates totals, groups, cache hit rate and average duration", () => {
    record({ filter: "none", interface: "cli", dataSource: "fresh", durationMs: 100 });
    record({ filter: "long-titles", interface: "api", dataSource: "cache", durationMs: 10 });
    record({ filter: "long-titles", interface: "api", dataSource: "cache", durationMs: 10 });
    repository.record({ ...rejected, durationMs: 0 });

    expect(repository.summary()).toEqual({
      total: 4,
      byFilter: { none: 1, "long-titles": 2, foo: 1 },
      byInterface: { cli: 2, api: 2 },
      byOutcome: { success: 3, error: 1 },
      cacheHitRate: 2 / 3,
      avgDurationMs: 30,
    });
  });

  it("summary() of an empty table is all zeros", () => {
    expect(repository.summary()).toEqual({
      total: 0,
      byFilter: {},
      byInterface: {},
      byOutcome: {},
      cacheHitRate: 0,
      avgDurationMs: 0,
    });
  });
});

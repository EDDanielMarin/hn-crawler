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

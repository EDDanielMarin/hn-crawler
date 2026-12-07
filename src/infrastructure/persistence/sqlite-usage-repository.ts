import type { Database, Statement } from "better-sqlite3";
import type { UsageRecorder } from "../../application/ports.js";
import type { NewUsageRecord } from "../../domain/usage.js";

interface InsertParams {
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

/** Stores usage events in the `usage_events` table (camelCase ↔ snake_case mapping). */
export class SqliteUsageRepository implements UsageRecorder {
  private readonly insert: Statement<[InsertParams]>;

  constructor(db: Database) {
    this.insert = db.prepare(`
      INSERT INTO usage_events (requested_at, filter, interface, outcome, error_code,
                                entries_returned, duration_ms, data_source, forced_refresh)
      VALUES (@requested_at, @filter, @interface, @outcome, @error_code,
              @entries_returned, @duration_ms, @data_source, @forced_refresh)
    `);
  }

  record(record: NewUsageRecord): void {
    this.insert.run({
      requested_at: record.requestedAt,
      filter: record.filter,
      interface: record.interface,
      outcome: record.outcome,
      error_code: record.errorCode,
      entries_returned: record.entriesReturned,
      duration_ms: record.durationMs,
      data_source: record.dataSource,
      forced_refresh: record.forcedRefresh ? 1 : 0,
    });
  }
}

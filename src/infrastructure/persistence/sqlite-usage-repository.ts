import type { Database, Statement } from "better-sqlite3";
import type { UsageRepository } from "../../application/ports.js";
import type {
  DataSource,
  NewUsageRecord,
  UsageErrorCode,
  UsageInterface,
  UsageOutcome,
  UsageRecord,
  UsageSummary,
} from "../../domain/usage.js";

interface UsageRow {
  id: number;
  requested_at: string;
  filter: string;
  interface: UsageInterface;
  outcome: UsageOutcome;
  error_code: UsageErrorCode | null;
  entries_returned: number | null;
  duration_ms: number;
  data_source: DataSource | null;
  forced_refresh: number;
}

type InsertParams = Omit<UsageRow, "id">;

interface GroupRow {
  key: string;
  count: number;
}

interface TotalsRow {
  total: number;
  avg_duration_ms: number;
  cache_hits: number;
  with_source: number;
}

/** SQL counting usage events per distinct value of one column, in first-seen order. */
const countBy = (column: "filter" | "interface" | "outcome"): string =>
  `SELECT ${column} AS key, COUNT(*) AS count FROM usage_events GROUP BY ${column} ORDER BY MIN(id)`;

const toCounts = (rows: readonly GroupRow[]): Record<string, number> =>
  Object.fromEntries(rows.map((row) => [row.key, row.count]));

const toRecord = (row: UsageRow): UsageRecord => ({
  id: row.id,
  requestedAt: row.requested_at,
  filter: row.filter,
  interface: row.interface,
  outcome: row.outcome,
  errorCode: row.error_code,
  entriesReturned: row.entries_returned,
  durationMs: row.duration_ms,
  dataSource: row.data_source,
  forcedRefresh: row.forced_refresh === 1,
});

/** Stores and queries usage events in the `usage_events` table. */
export class SqliteUsageRepository implements UsageRepository {
  private readonly insert: Statement<[InsertParams]>;
  private readonly selectRecent: Statement<[number], UsageRow>;
  private readonly selectTotals: Statement<[], TotalsRow>;
  private readonly countByFilter: Statement<[], GroupRow>;
  private readonly countByInterface: Statement<[], GroupRow>;
  private readonly countByOutcome: Statement<[], GroupRow>;

  constructor(db: Database) {
    this.insert = db.prepare(`
      INSERT INTO usage_events (requested_at, filter, interface, outcome, error_code,
                                entries_returned, duration_ms, data_source, forced_refresh)
      VALUES (@requested_at, @filter, @interface, @outcome, @error_code,
              @entries_returned, @duration_ms, @data_source, @forced_refresh)
    `);
    this.selectRecent = db.prepare("SELECT * FROM usage_events ORDER BY id DESC LIMIT ?");
    this.selectTotals = db.prepare(`
      SELECT COUNT(*)                                   AS total,
             COALESCE(AVG(duration_ms), 0)              AS avg_duration_ms,
             COALESCE(SUM(data_source = 'cache'), 0)    AS cache_hits,
             COUNT(data_source)                         AS with_source
      FROM usage_events
    `);
    this.countByFilter = db.prepare(countBy("filter"));
    this.countByInterface = db.prepare(countBy("interface"));
    this.countByOutcome = db.prepare(countBy("outcome"));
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

  recent(limit: number): UsageRecord[] {
    return this.selectRecent.all(limit).map(toRecord);
  }

  summary(): UsageSummary {
    const totals = this.selectTotals.get() ?? {
      total: 0,
      avg_duration_ms: 0,
      cache_hits: 0,
      with_source: 0,
    };
    return {
      total: totals.total,
      byFilter: toCounts(this.countByFilter.all()),
      byInterface: toCounts(this.countByInterface.all()),
      byOutcome: toCounts(this.countByOutcome.all()),
      cacheHitRate: totals.with_source === 0 ? 0 : totals.cache_hits / totals.with_source,
      avgDurationMs: totals.avg_duration_ms,
    };
  }
}

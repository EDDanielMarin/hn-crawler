import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import BetterSqlite3, { type Database } from "better-sqlite3";

/** Database schema, applied idempotently on every start. */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS usage_events (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  requested_at     TEXT    NOT NULL,
  filter           TEXT    NOT NULL,
  interface        TEXT    NOT NULL CHECK (interface IN ('cli','api')),
  outcome          TEXT    NOT NULL CHECK (outcome IN ('success','error')),
  error_code       TEXT,
  entries_returned INTEGER,
  duration_ms      REAL    NOT NULL,
  data_source      TEXT    CHECK (data_source IN ('fresh','cache')),
  forced_refresh   INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_usage_requested_at ON usage_events (requested_at DESC);

CREATE TABLE IF NOT EXISTS snapshots (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  fetched_at  TEXT NOT NULL,
  entries     TEXT NOT NULL
);
`;

const IN_MEMORY = ":memory:";

/** Creates the tables and indexes if they do not exist yet; safe to run on every start. */
export function applySchema(db: Database): void {
  db.exec(SCHEMA);
}

/**
 * Opens (creating if needed) the SQLite database used for usage events and the snapshot cache.
 * WAL mode lets the CLI and a running API server share the same file safely.
 */
export function openDatabase(path: string): Database {
  if (path !== IN_MEMORY) mkdirSync(dirname(path), { recursive: true });
  const db = new BetterSqlite3(path);
  if (path !== IN_MEMORY) db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 2000");
  applySchema(db);
  return db;
}

import type { Database, Statement } from "better-sqlite3";
import type { Snapshot, SnapshotStore } from "../../application/ports.js";
import { createEntry, type RawEntry } from "../../domain/entry.js";

const KEEP_LAST = 10;

interface SnapshotRow {
  fetched_at: string;
  entries: string;
}

/**
 * Persists snapshots in SQLite so the cache also works across CLI invocations (each one is a new
 * process). Entries are stored as JSON because they are always read and written as a whole.
 */
export class SqliteSnapshotStore implements SnapshotStore {
  private readonly selectLatest: Statement<[], SnapshotRow>;
  private readonly insert: Statement<[string, string]>;
  private readonly prune: Statement<[number]>;
  private readonly saveTransaction: (snapshot: Snapshot) => void;

  constructor(db: Database) {
    this.selectLatest = db.prepare(
      "SELECT fetched_at, entries FROM snapshots ORDER BY id DESC LIMIT 1",
    );
    this.insert = db.prepare("INSERT INTO snapshots (fetched_at, entries) VALUES (?, ?)");
    this.prune = db.prepare(
      "DELETE FROM snapshots WHERE id NOT IN (SELECT id FROM snapshots ORDER BY id DESC LIMIT ?)",
    );
    this.saveTransaction = db.transaction((snapshot: Snapshot) => {
      this.insert.run(snapshot.fetchedAt.toISOString(), JSON.stringify(snapshot.entries));
      this.prune.run(KEEP_LAST);
    });
  }

  latest(): Snapshot | null {
    const row = this.selectLatest.get();
    if (!row) return null;
    const raw = JSON.parse(row.entries) as RawEntry[];
    return { fetchedAt: new Date(row.fetched_at), entries: raw.map(createEntry) };
  }

  save(snapshot: Snapshot): void {
    this.saveTransaction(snapshot);
  }
}

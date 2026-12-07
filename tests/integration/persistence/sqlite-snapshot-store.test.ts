import { beforeEach, describe, expect, it } from "vitest";
import type { Database } from "better-sqlite3";
import { createEntry } from "../../../src/domain/entry.js";
import { openDatabase } from "../../../src/infrastructure/persistence/database.js";
import { SqliteSnapshotStore } from "../../../src/infrastructure/persistence/sqlite-snapshot-store.js";

const entries = [
  createEntry({ rank: 1, title: "First entry title", points: 10, comments: 2 }),
  createEntry({ rank: 2, title: "Second", points: 0, comments: 0 }),
];

describe("SqliteSnapshotStore", () => {
  let db: Database;
  let store: SqliteSnapshotStore;

  beforeEach(() => {
    db = openDatabase(":memory:");
    store = new SqliteSnapshotStore(db);
  });

  it("returns null when nothing has been stored", () => {
    expect(store.latest()).toBeNull();
  });

  it("round-trips the latest snapshot", () => {
    const fetchedAt = new Date("2026-12-06T12:00:00.000Z");
    store.save({ fetchedAt, entries });

    expect(store.latest()).toEqual({ fetchedAt, entries });
  });

  it("returns the most recently saved snapshot", () => {
    store.save({ fetchedAt: new Date("2026-12-06T12:00:00.000Z"), entries });
    store.save({ fetchedAt: new Date("2026-12-06T12:05:00.000Z"), entries: entries.slice(0, 1) });

    expect(store.latest()?.entries).toHaveLength(1);
  });

  it("keeps only the last 10 snapshots", () => {
    for (let i = 0; i < 12; i++) {
      store.save({ fetchedAt: new Date(Date.UTC(2026, 11, 6, 12, i)), entries });
    }
    const { count } = db
      .prepare<[], { count: number }>("SELECT COUNT(*) AS count FROM snapshots")
      .get() ?? {
      count: -1,
    };

    expect(count).toBe(10);
    expect(store.latest()?.fetchedAt.toISOString()).toBe("2026-12-06T12:11:00.000Z");
  });
});

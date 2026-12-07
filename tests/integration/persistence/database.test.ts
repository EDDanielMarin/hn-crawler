import { afterEach, describe, expect, it } from "vitest";
import type { Database } from "better-sqlite3";
import { openDatabase } from "../../../src/infrastructure/persistence/database.js";

describe("openDatabase", () => {
  let db: Database | undefined;
  afterEach(() => db?.close());

  const tables = (database: Database): string[] =>
    database
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all()
      .map((row) => row.name);

  it("creates the usage_events and snapshots tables", () => {
    db = openDatabase(":memory:");
    expect(tables(db)).toEqual(["snapshots", "usage_events"]);
  });

  it("applies the schema idempotently", () => {
    const database = openDatabase(":memory:");
    db = database;
    expect(() => {
      openDatabase.applySchema(database);
    }).not.toThrow();
    expect(tables(database)).toEqual(["snapshots", "usage_events"]);
  });

  it("enforces the CHECK constraints from the data model", () => {
    db = openDatabase(":memory:");
    const insert = db.prepare(
      `INSERT INTO usage_events (requested_at, filter, interface, outcome, duration_ms)
       VALUES ('2026-12-06T00:00:00.000Z', 'none', ?, 'success', 1)`,
    );
    expect(() => insert.run("web")).toThrow(/CHECK constraint/);
    expect(() => insert.run("cli")).not.toThrow();
  });
});

import type { Entry } from "../domain/entry.js";
import { applyFilter, resolveFilter } from "../domain/filters.js";
import type { DataSource } from "../domain/usage.js";
import type { SnapshotSource } from "./ports.js";

export interface EntriesQuery {
  /** Raw filter id as typed by the user; validated here so both interfaces behave the same. */
  readonly filter?: string;
  readonly refresh?: boolean;
}

/** Same shape as the CLI `--json` output and the `GET /entries` response body. */
export interface EntriesResult {
  readonly filter: string;
  readonly fetchedAt: string;
  readonly dataSource: DataSource;
  readonly count: number;
  readonly entries: readonly Entry[];
}

/** Anything that answers an entries query: the use case itself or a decorator around it. */
export interface EntriesFinder {
  execute(query: EntriesQuery): Promise<EntriesResult>;
}

/** Use case: obtain the current front-page entries, optionally filtered. */
export class GetEntries implements EntriesFinder {
  constructor(private readonly snapshots: SnapshotSource) {}

  async execute(query: EntriesQuery): Promise<EntriesResult> {
    // Resolve first: an invalid filter fails fast without touching the network.
    const filter = resolveFilter(query.filter ?? "none");
    const { snapshot, dataSource } = await this.snapshots.get({ refresh: query.refresh ?? false });
    const entries = applyFilter(snapshot.entries, filter);
    return {
      filter: filter.id,
      fetchedAt: snapshot.fetchedAt.toISOString(),
      dataSource,
      count: entries.length,
      entries,
    };
  }
}

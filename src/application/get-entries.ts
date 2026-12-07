import type { Entry } from "../domain/entry.js";
import { applyFilter, resolveFilter } from "../domain/filters.js";
import type { DataSource } from "../domain/usage.js";
import type { SnapshotProvider } from "./snapshot-provider.js";

export interface GetEntriesRequest {
  /** Raw filter id as typed by the user; validated here so both interfaces behave the same. */
  readonly filter?: string;
  readonly refresh?: boolean;
}

/** Same shape as the `EntriesResponse` of the HTTP contract and the CLI `--json` output. */
export interface EntriesResult {
  readonly filter: string;
  readonly fetchedAt: string;
  readonly dataSource: DataSource;
  readonly count: number;
  readonly entries: readonly Entry[];
}

/** Use case shared by the CLI and the HTTP API: obtain the current entries, optionally filtered. */
export class GetEntries {
  constructor(private readonly snapshots: SnapshotProvider) {}

  async execute(request: GetEntriesRequest = {}): Promise<EntriesResult> {
    // Resolve first: an invalid filter fails fast without touching the network.
    const filter = resolveFilter(request.filter ?? "none");
    const { snapshot, dataSource } = await this.snapshots.get({
      refresh: request.refresh ?? false,
    });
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

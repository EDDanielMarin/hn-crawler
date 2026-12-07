import type { Entry } from "../domain/entry.js";
import type { DataSource } from "../domain/usage.js";
import type { SnapshotProvider } from "./snapshot-provider.js";

export interface GetEntriesRequest {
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

/** Use case shared by the CLI and the HTTP API: obtain the current entries. */
export class GetEntries {
  constructor(private readonly snapshots: SnapshotProvider) {}

  async execute(request: GetEntriesRequest = {}): Promise<EntriesResult> {
    const { snapshot, dataSource } = await this.snapshots.get({
      refresh: request.refresh ?? false,
    });
    return {
      filter: "none",
      fetchedAt: snapshot.fetchedAt.toISOString(),
      dataSource,
      count: snapshot.entries.length,
      entries: snapshot.entries,
    };
  }
}

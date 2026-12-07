import type { Entry } from "../domain/entry.js";
import { applyFilter, resolveFilter } from "../domain/filters.js";
import {
  buildUsageRecord,
  type DataSource,
  type UsageContext,
  type UsageInterface,
  type UsageResult,
} from "../domain/usage.js";
import type { Clock, Logger, UsageRecorder } from "./ports.js";
import type { SnapshotProvider } from "./snapshot-provider.js";

export interface GetEntriesRequest {
  /** Raw filter id as typed by the user; validated here so both interfaces behave the same. */
  readonly filter?: string;
  readonly refresh?: boolean;
  /** Delivery channel, recorded in usage data. */
  readonly interface: UsageInterface;
}

/** Same shape as the `EntriesResponse` of the HTTP contract and the CLI `--json` output. */
export interface EntriesResult {
  readonly filter: string;
  readonly fetchedAt: string;
  readonly dataSource: DataSource;
  readonly count: number;
  readonly entries: readonly Entry[];
}

export interface GetEntriesDeps {
  readonly snapshots: SnapshotProvider;
  readonly usage: UsageRecorder;
  readonly clock: Clock;
  readonly logger: Logger;
}

/**
 * Use case shared by the CLI and the HTTP API: obtain the current entries, optionally filtered,
 * and record exactly one usage event per request whatever the outcome.
 */
export class GetEntries {
  constructor(private readonly deps: GetEntriesDeps) {}

  async execute(request: GetEntriesRequest): Promise<EntriesResult> {
    const requestedAt = this.deps.clock.now();
    const filterId = request.filter ?? "none";
    const refresh = request.refresh ?? false;
    const track = (result: UsageResult): void => {
      this.track(
        {
          requestedAt,
          finishedAt: this.deps.clock.now(),
          filter: filterId,
          interface: request.interface,
          forcedRefresh: refresh,
        },
        result,
      );
    };

    try {
      const result = await this.run(filterId, refresh);
      track({ ok: true, entriesReturned: result.count, dataSource: result.dataSource });
      return result;
    } catch (error) {
      track({ ok: false, error });
      throw error;
    }
  }

  private async run(filterId: string, refresh: boolean): Promise<EntriesResult> {
    // Resolve first: an invalid filter fails fast without touching the network.
    const filter = resolveFilter(filterId);
    const { snapshot, dataSource } = await this.deps.snapshots.get({ refresh });
    const entries = applyFilter(snapshot.entries, filter);
    return {
      filter: filter.id,
      fetchedAt: snapshot.fetchedAt.toISOString(),
      dataSource,
      count: entries.length,
      entries,
    };
  }

  /** Usage tracking must never break the user's request: failures are only logged. */
  private track(context: UsageContext, result: UsageResult): void {
    try {
      this.deps.usage.record(buildUsageRecord(context, result));
    } catch (error) {
      this.deps.logger.warn({ err: error, filter: context.filter }, "failed to record usage");
    }
  }
}

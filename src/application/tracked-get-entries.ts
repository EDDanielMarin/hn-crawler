import {
  buildUsageRecord,
  type UsageContext,
  type UsageInterface,
  type UsageResult,
} from "../domain/usage.js";
import type { EntriesFinder, EntriesQuery, EntriesResult } from "./get-entries.js";
import type { Clock, Logger, UsageRecorder } from "./ports.js";

export interface TrackedEntriesRequest extends EntriesQuery {
  /** Delivery channel, recorded in usage data. */
  readonly interface: UsageInterface;
}

export interface UsageTrackingDeps {
  readonly usage: UsageRecorder;
  readonly clock: Clock;
  readonly logger: Logger;
}

/**
 * Decorator that records exactly one usage event per entries request, whatever the outcome
 * (success, source error or rejected filter). The wrapped use case knows nothing about tracking.
 */
export class TrackedGetEntries {
  constructor(
    private readonly inner: EntriesFinder,
    private readonly deps: UsageTrackingDeps,
  ) {}

  async execute(request: TrackedEntriesRequest): Promise<EntriesResult> {
    const requestedAt = this.deps.clock.now();
    const track = (result: UsageResult): void => {
      this.record(
        {
          requestedAt,
          finishedAt: this.deps.clock.now(),
          filter: request.filter ?? "none",
          interface: request.interface,
          forcedRefresh: request.refresh ?? false,
        },
        result,
      );
    };

    try {
      const result = await this.inner.execute(request);
      track({ ok: true, entriesReturned: result.count, dataSource: result.dataSource });
      return result;
    } catch (error) {
      track({ ok: false, error });
      throw error;
    }
  }

  /** Usage tracking must never break the user's request: failures are only logged. */
  private record(context: UsageContext, result: UsageResult): void {
    try {
      this.deps.usage.record(buildUsageRecord(context, result));
    } catch (error) {
      this.deps.logger.warn({ err: error, filter: context.filter }, "failed to record usage");
    }
  }
}

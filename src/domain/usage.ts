import type { DomainErrorCode } from "./errors.js";

/** Delivery channel that served a request. */
export type UsageInterface = "cli" | "api";

export type UsageOutcome = "success" | "error";

/** Whether the entries came from a fresh download or from the cached snapshot. */
export type DataSource = "fresh" | "cache";

/** Error codes that can be stored in a usage record. */
export type UsageErrorCode = DomainErrorCode | "INTERNAL";

/** A usage record before persistence assigns it an id. */
export interface NewUsageRecord {
  /** ISO-8601 UTC timestamp of the request. */
  readonly requestedAt: string;
  /** Raw filter value requested (kept verbatim so rejected values are visible). */
  readonly filter: string;
  readonly interface: UsageInterface;
  readonly outcome: UsageOutcome;
  readonly errorCode: UsageErrorCode | null;
  readonly entriesReturned: number | null;
  readonly durationMs: number;
  readonly dataSource: DataSource | null;
  readonly forcedRefresh: boolean;
}

export interface UsageRecord extends NewUsageRecord {
  readonly id: number;
}

export interface UsageSummary {
  readonly total: number;
  readonly byFilter: Readonly<Record<string, number>>;
  readonly byInterface: Readonly<Record<string, number>>;
  readonly byOutcome: Readonly<Record<string, number>>;
  /** Cache hits divided by records that obtained a snapshot; 0 when there are none. */
  readonly cacheHitRate: number;
  readonly avgDurationMs: number;
}

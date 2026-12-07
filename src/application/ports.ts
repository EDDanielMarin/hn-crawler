import type { Entry } from "../domain/entry.js";
import type { DataSource, NewUsageRecord, UsageRecord, UsageSummary } from "../domain/usage.js";

/** The set of entries obtained in one retrieval, with the time it was taken. */
export interface Snapshot {
  readonly fetchedAt: Date;
  readonly entries: readonly Entry[];
}

/** Downloads the front page HTML. Throws `SourceUnavailableError` on failure. */
export interface PageFetcher {
  fetch(): Promise<string>;
}

/** Turns front page HTML into entries. Throws `SourceUnparsableError` when nothing is found. */
export interface FrontPageParser {
  parse(html: string): Entry[];
}

/** A snapshot together with where it came from (fresh download or cache). */
export interface ProvidedSnapshot {
  readonly snapshot: Snapshot;
  readonly dataSource: DataSource;
}

/** Supplies the current snapshot, deciding between the cache and a fresh download. */
export interface SnapshotSource {
  get(options: { refresh: boolean }): Promise<ProvidedSnapshot>;
}

export interface SnapshotStore {
  latest(): Snapshot | null;
  save(snapshot: Snapshot): void;
}

/** Write side of usage tracking (used by TrackedGetEntries). */
export interface UsageRecorder {
  record(record: NewUsageRecord): void;
}

/** Read side of usage tracking (used by UsageReporter). */
export interface UsageReader {
  recent(limit: number): UsageRecord[];
  summary(): UsageSummary;
}

/** The full usage storage port from the data model. */
export type UsageRepository = UsageRecorder & UsageReader;

export interface Clock {
  now(): Date;
}

/** Minimal structured logger contract (satisfied by pino). */
export interface Logger {
  info(obj: object, msg?: string): void;
  warn(obj: object, msg?: string): void;
  error(obj: object, msg?: string): void;
}

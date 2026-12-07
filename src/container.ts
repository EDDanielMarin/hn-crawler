import type { Database } from "better-sqlite3";
import type { Logger as PinoLogger } from "pino";
import { GetEntries } from "./application/get-entries.js";
import type { Clock, FrontPageParser, PageFetcher } from "./application/ports.js";
import { SnapshotProvider } from "./application/snapshot-provider.js";
import { TrackedGetEntries } from "./application/tracked-get-entries.js";
import { UsageReporter } from "./application/usage-reporter.js";
import type { AppConfig } from "./config.js";
import { CheerioFrontPageParser } from "./infrastructure/hn/cheerio-front-page-parser.js";
import { HttpPageFetcher } from "./infrastructure/hn/http-page-fetcher.js";
import { createLogger } from "./infrastructure/logger.js";
import { openDatabase } from "./infrastructure/persistence/database.js";
import { SqliteSnapshotStore } from "./infrastructure/persistence/sqlite-snapshot-store.js";
import { SqliteUsageRepository } from "./infrastructure/persistence/sqlite-usage-repository.js";
import { SystemClock } from "./infrastructure/system-clock.js";

/** Ports and infrastructure that tests may replace. */
export interface ContainerOverrides {
  readonly logger?: PinoLogger;
  readonly clock?: Clock;
  readonly db?: Database;
  readonly fetcher?: PageFetcher;
  readonly parser?: FrontPageParser;
}

/**
 * What the delivery adapters (CLI, HTTP) may use: configuration, the logger and the application
 * services. Infrastructure (database, clock, HTTP client) stays private to the composition root.
 */
export interface Container {
  readonly config: AppConfig;
  readonly logger: PinoLogger;
  readonly getEntries: TrackedGetEntries;
  readonly usageReporter: UsageReporter;
  /** Releases resources (closes the database). Idempotent. */
  close(): void;
}

/**
 * Composition root: the only module that knows concrete adapters. Both the CLI and the HTTP API
 * are built from the same container, so they share every application service.
 */
export function createContainer(config: AppConfig, overrides: ContainerOverrides = {}): Container {
  const logger = overrides.logger ?? createLogger(config.logLevel);
  const clock = overrides.clock ?? new SystemClock();
  const db = overrides.db ?? openDatabase(config.dbPath);

  const snapshots = new SnapshotProvider({
    fetcher:
      overrides.fetcher ??
      new HttpPageFetcher({ url: config.hnUrl, timeoutMs: config.fetchTimeoutMs }),
    parser: overrides.parser ?? new CheerioFrontPageParser(),
    store: new SqliteSnapshotStore(db),
    clock,
    ttlMs: config.cacheTtlSeconds * 1000,
  });

  const usage = new SqliteUsageRepository(db);

  return {
    config,
    logger,
    getEntries: new TrackedGetEntries(new GetEntries(snapshots), { usage, clock, logger }),
    usageReporter: new UsageReporter(usage),
    close: () => {
      if (db.open) db.close();
    },
  };
}

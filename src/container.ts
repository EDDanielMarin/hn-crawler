import type { Database } from "better-sqlite3";
import type { Clock, Logger } from "./application/ports.js";
import type { AppConfig } from "./config.js";
import { createLogger } from "./infrastructure/logger.js";
import { openDatabase } from "./infrastructure/persistence/database.js";
import { SystemClock } from "./infrastructure/system-clock.js";

/** Ports and infrastructure that tests may replace. */
export interface ContainerOverrides {
  readonly logger?: Logger;
  readonly clock?: Clock;
  readonly db?: Database;
}

export interface Container {
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly clock: Clock;
  readonly db: Database;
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

  return {
    config,
    logger,
    clock,
    db,
    close: () => {
      if (db.open) db.close();
    },
  };
}

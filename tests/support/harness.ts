import type { Database } from "better-sqlite3";
import type { PageFetcher } from "../../src/application/ports.js";
import { loadConfig } from "../../src/config.js";
import { createContainer, type Container } from "../../src/container.js";
import { openDatabase } from "../../src/infrastructure/persistence/database.js";
import { runCli } from "../../src/interfaces/cli/program.js";
import { FakeClock, FakeFetcher, silentLogger } from "./fakes.js";
import { readFixture, REAL_FRONT_PAGE } from "./fixtures.js";

export interface TestContext {
  readonly container: Container;
  /** The container's in-memory database, for assertions on stored rows. */
  readonly db: Database;
  readonly fetcher: PageFetcher;
  readonly clock: FakeClock;
}

/** A fully wired container on an in-memory database with fake fetcher and clock. */
export function createTestContext(
  options: { fetcher?: PageFetcher; clock?: FakeClock; env?: Record<string, string> } = {},
): TestContext {
  const fetcher = options.fetcher ?? new FakeFetcher(readFixture(REAL_FRONT_PAGE));
  const clock = options.clock ?? new FakeClock();
  const db = openDatabase(":memory:");
  const container = createContainer(loadConfig({ HN_DB_PATH: ":memory:", ...options.env }), {
    logger: silentLogger,
    db,
    clock,
    fetcher,
  });
  return { container, db, fetcher, clock };
}

export interface CliRun {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Runs the CLI in-process, capturing stdout, stderr and the exit code. */
export async function runCliCapture(
  container: Container,
  args: readonly string[],
): Promise<CliRun> {
  let stdout = "";
  let stderr = "";
  const code = await runCli(args, {
    container,
    io: {
      stdout: (text) => {
        stdout += text;
      },
      stderr: (text) => {
        stderr += text;
      },
    },
  });
  return { code, stdout, stderr };
}

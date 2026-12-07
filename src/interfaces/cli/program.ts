import { Command, CommanderError } from "commander";
import { MAX_USAGE_LIMIT } from "../../application/usage-reporter.js";
import type { Container } from "../../container.js";
import { DomainError, InvalidInputError, type DomainErrorCode } from "../../domain/errors.js";
import { filterInfos } from "../filter-info.js";
import { startServer } from "../http/app.js";
import {
  renderEntriesTable,
  renderFiltersTable,
  renderJson,
  renderUsageSummary,
  renderUsageTable,
} from "./formatters.js";

const filterIds = (): string =>
  filterInfos()
    .map((f) => f.id)
    .join(" | ");

export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

export interface CliDeps {
  readonly container: Container;
  readonly io: CliIo;
}

/** Process exit codes. */
export const EXIT = { ok: 0, unexpected: 1, invalidInput: 2, sourceError: 3 } as const;

const EXIT_BY_CODE: Record<DomainErrorCode, number> = {
  INVALID_FILTER: EXIT.invalidInput,
  INVALID_INPUT: EXIT.invalidInput,
  SOURCE_UNAVAILABLE: EXIT.sourceError,
  SOURCE_UNPARSABLE: EXIT.sourceError,
};

interface EntriesOptions {
  readonly filter: string;
  readonly refresh?: boolean;
  readonly json?: boolean;
}

/**
 * Runs the CLI in-process and resolves with the exit code. Data goes to `io.stdout`; messages and
 * errors go to `io.stderr`. All behaviour lives in the shared application services.
 */
export async function runCli(args: readonly string[], { container, io }: CliDeps): Promise<number> {
  let exitCode: number = EXIT.ok;

  const handle =
    <A extends unknown[]>(action: (...a: A) => void | Promise<void>) =>
    async (...a: A): Promise<void> => {
      try {
        await action(...a);
      } catch (error) {
        exitCode = reportError(error, container, io);
      }
    };

  const program = new Command()
    .name("hn-crawler")
    .description("Hacker News front-page crawler with title filters and usage tracking")
    .exitOverride()
    .configureOutput({ writeOut: io.stdout, writeErr: io.stderr });

  program
    .command("entries")
    .description("show the first 30 front-page entries, optionally filtered")
    // Validation is left to the use case (not commander `choices`) so rejections are tracked.
    .option("-f, --filter <id>", `filter to apply (${filterIds()})`, "none")
    .option("-r, --refresh", "ignore the snapshot cache and fetch now")
    .option("--json", "print the same JSON body as GET /entries")
    .action(
      handle(async (options: EntriesOptions) => {
        const result = await container.getEntries.execute({
          interface: "cli",
          filter: options.filter,
          refresh: options.refresh ?? false,
        });
        io.stdout(options.json ? renderJson(result) : renderEntriesTable(result));
      }),
    );

  program
    .command("filters")
    .description("list the available filters")
    .option("--json", "print the same JSON body as GET /filters")
    .action((options: { json?: boolean }) => {
      const filters = filterInfos();
      io.stdout(options.json ? renderJson(filters) : renderFiltersTable(filters));
    });

  program
    .command("usage")
    .description("show recorded usage: recent requests (default) or a summary")
    .argument("[view]", 'omit for recent requests, or "summary" for aggregates')
    .option("-l, --limit <n>", `number of recent records (1-${MAX_USAGE_LIMIT})`)
    .option("--json", "print the same JSON body as GET /usage or GET /usage/summary")
    .action(
      handle((view: string | undefined, options: { limit?: string; json?: boolean }) => {
        const reporter = container.usageReporter;
        if (view === "summary") {
          const summary = reporter.summary();
          io.stdout(options.json ? renderJson(summary) : renderUsageSummary(summary));
          return;
        }
        if (view !== undefined) {
          throw new InvalidInputError("view", `Unknown usage view "${view}". Use "summary".`);
        }
        const records = reporter.recent(
          options.limit === undefined ? undefined : Number(options.limit),
        );
        io.stdout(options.json ? renderJson(records) : renderUsageTable(records));
      }),
    );

  program
    .command("serve")
    .description("start the HTTP API")
    .option("-p, --port <n>", "port to listen on (default: PORT or 3000)")
    .action(
      handle(async (options: { port?: string }) => {
        const port = options.port === undefined ? container.config.port : Number(options.port);
        const address = await startServer(container, port);
        io.stderr(`HN crawler API listening on ${address}\n`);
      }),
    );

  try {
    await program.parseAsync(args, { from: "user" });
  } catch (error) {
    if (error instanceof CommanderError) {
      const informational = ["commander.helpDisplayed", "commander.version", "commander.help"];
      return informational.includes(error.code) ? EXIT.ok : EXIT.invalidInput;
    }
    throw error;
  }
  return exitCode;
}

function reportError(error: unknown, container: Container, io: CliIo): number {
  if (error instanceof DomainError) {
    io.stderr(`Error: ${error.message}\n`);
    return EXIT_BY_CODE[error.code];
  }
  container.logger.error({ err: error }, "unexpected CLI error");
  io.stderr(`Unexpected error: ${error instanceof Error ? error.message : String(error)}\n`);
  return EXIT.unexpected;
}

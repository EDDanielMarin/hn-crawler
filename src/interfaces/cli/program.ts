import { Command, CommanderError } from "commander";
import type { Container } from "../../container.js";
import { DomainError } from "../../domain/errors.js";
import { createCommandContext, type CliIo, type ServerStartedHook } from "./command-context.js";
import { registerEntriesCommand } from "./commands/entries.js";
import { registerFiltersCommand } from "./commands/filters.js";
import { registerServeCommand } from "./commands/serve.js";
import { registerUsageCommand } from "./commands/usage.js";
import { EXIT, exitCodeFor } from "./exit-codes.js";

export type { CliIo } from "./command-context.js";

export interface CliDeps {
  readonly container: Container;
  readonly io: CliIo;
  /** Process wiring for `serve` (the entry point passes signal handling); no-op by default. */
  readonly onServerStarted?: ServerStartedHook;
}

const COMMANDS = [
  registerEntriesCommand,
  registerFiltersCommand,
  registerUsageCommand,
  registerServeCommand,
] as const;

const INFORMATIONAL = new Set(["commander.helpDisplayed", "commander.help", "commander.version"]);

/**
 * Runs the CLI in-process and resolves with the exit code. Data goes to `io.stdout`; messages and
 * errors go to `io.stderr`. All behaviour lives in the shared application services.
 */
export async function runCli(
  args: readonly string[],
  { container, io, onServerStarted = () => undefined }: CliDeps,
): Promise<number> {
  let exitCode: number = EXIT.ok;
  const ctx = createCommandContext({
    container,
    io,
    onServerStarted,
    onError: (error) => {
      reportError(error, container, io);
      exitCode = exitCodeFor(error);
    },
  });

  const program = new Command()
    .name("hn-crawler")
    .description("Hacker News front-page crawler with title filters and usage tracking")
    .exitOverride()
    .configureOutput({ writeOut: io.stdout, writeErr: io.stderr });
  COMMANDS.forEach((register) => {
    register(program, ctx);
  });

  try {
    await program.parseAsync(args, { from: "user" });
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error;
    return INFORMATIONAL.has(error.code) ? EXIT.ok : EXIT.invalidInput;
  }
  return exitCode;
}

function reportError(error: unknown, container: Container, io: CliIo): void {
  if (error instanceof DomainError) {
    io.stderr(`Error: ${error.message}\n`);
    return;
  }
  container.logger.error({ err: error }, "unexpected CLI error");
  io.stderr(`Unexpected error: ${error instanceof Error ? error.message : String(error)}\n`);
}

import type { Command } from "commander";
import { MAX_USAGE_LIMIT } from "../../../application/usage-reporter.js";
import { InvalidInputError } from "../../../domain/errors.js";
import type { CommandContext } from "../command-context.js";
import { renderUsageSummary, renderUsageTable } from "../formatters.js";

interface UsageOptions {
  readonly limit?: string;
  readonly json?: boolean;
}

export function registerUsageCommand(program: Command, ctx: CommandContext): void {
  program
    .command("usage")
    .description("show recorded usage: recent requests (default) or a summary")
    .argument("[view]", 'omit for recent requests, or "summary" for aggregates')
    .option("-l, --limit <n>", `number of recent records (1-${MAX_USAGE_LIMIT})`)
    .option("--json", "print the same JSON body as GET /usage or GET /usage/summary")
    .action(
      ctx.guard((view: string | undefined, options: UsageOptions) => {
        const reporter = ctx.container.usageReporter;

        if (view === undefined) {
          const limit = options.limit === undefined ? undefined : Number(options.limit);
          ctx.print(reporter.recent(limit), renderUsageTable, options.json);
        } else if (view === "summary") {
          ctx.print(reporter.summary(), renderUsageSummary, options.json);
        } else {
          throw new InvalidInputError("view", `Unknown usage view "${view}". Use "summary".`);
        }
      }),
    );
}

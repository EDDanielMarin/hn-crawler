import type { Command } from "commander";
import { filterInfos } from "../../filter-info.js";
import type { CommandContext } from "../command-context.js";
import { renderEntriesTable } from "../formatters.js";

interface EntriesOptions {
  readonly filter: string;
  readonly refresh?: boolean;
  readonly json?: boolean;
}

const filterIds = (): string =>
  filterInfos()
    .map((f) => f.id)
    .join(" | ");

export function registerEntriesCommand(program: Command, ctx: CommandContext): void {
  program
    .command("entries")
    .description("show the first 30 front-page entries, optionally filtered")
    // Validation is left to the use case (not commander `choices`) so rejections are tracked.
    .option("-f, --filter <id>", `filter to apply (${filterIds()})`, "none")
    .option("-r, --refresh", "ignore the snapshot cache and fetch now")
    .option("--json", "print the same JSON body as GET /entries")
    .action(
      ctx.guard(async (options: EntriesOptions) => {
        const result = await ctx.container.getEntries.execute({
          interface: "cli",
          filter: options.filter,
          refresh: options.refresh ?? false,
        });
        ctx.print(result, renderEntriesTable, options.json);
      }),
    );
}

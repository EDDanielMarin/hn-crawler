import type { Command } from "commander";
import { filterInfos } from "../../filter-info.js";
import type { CommandContext } from "../command-context.js";
import { renderFiltersTable } from "../formatters.js";

export function registerFiltersCommand(program: Command, ctx: CommandContext): void {
  program
    .command("filters")
    .description("list the available filters")
    .option("--json", "print the same JSON body as GET /filters")
    .action((options: { json?: boolean }) => {
      ctx.print(filterInfos(), renderFiltersTable, options.json);
    });
}

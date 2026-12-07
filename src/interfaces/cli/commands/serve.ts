import type { Command } from "commander";
import { startServer } from "../../http/app.js";
import type { CommandContext } from "../command-context.js";

export function registerServeCommand(program: Command, ctx: CommandContext): void {
  program
    .command("serve")
    .description("start the HTTP API")
    .option("-p, --port <n>", "port to listen on (default: PORT or 3000)")
    .action(
      ctx.guard(async (options: { port?: string }) => {
        const port = options.port === undefined ? ctx.container.config.port : Number(options.port);
        const server = await startServer(ctx.container, port);
        ctx.onServerStarted(server.stop);
        ctx.io.stderr(`HN crawler API listening on ${server.address}\n`);
      }),
    );
}

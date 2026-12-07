#!/usr/bin/env node
import { loadConfig } from "./config.js";
import { createContainer } from "./container.js";
import { runCli } from "./interfaces/cli/program.js";
import { stopOnSignals } from "./process-signals.js";

const container = createContainer(loadConfig(process.env));

process.exitCode = await runCli(process.argv.slice(2), {
  container,
  io: {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  },
  onServerStarted: stopOnSignals,
});

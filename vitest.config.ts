import { defineConfig } from "vitest/config";

// Opt-in suites: live hits the real site; perf measures timings and must run alone.
const optIn = { live: process.env.HN_LIVE === "1", perf: process.env.HN_PERF === "1" };
const excluded = Object.entries(optIn)
  .filter(([, enabled]) => !enabled)
  .map(([suite]) => `tests/${suite}/**`);

export default defineConfig({
  test: {
    environment: "node",
    passWithNoTests: true,
    // Generous limits: a cold first run (no transform cache, all files in parallel) on a slow
    // machine can take seconds to import and compile Fastify schemas.
    testTimeout: 15_000,
    hookTimeout: 15_000,
    include: ["tests/**/*.test.ts"],
    exclude: ["node_modules/**", ...excluded],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/cli.ts", "src/server.ts"],
      reporter: ["text", "html"],
    },
  },
});

import { defineConfig } from "vitest/config";

const live = process.env.HN_LIVE === "1";

export default defineConfig({
  test: {
    environment: "node",
    passWithNoTests: true,
    include: ["tests/**/*.test.ts"],
    exclude: live ? ["node_modules/**"] : ["node_modules/**", "tests/live/**"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/cli.ts", "src/server.ts"],
      reporter: ["text", "html"],
    },
  },
});

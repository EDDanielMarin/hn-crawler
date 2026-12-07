import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";
import { createContainer } from "../../src/container.js";
import { openDatabase } from "../../src/infrastructure/persistence/database.js";
import { silentLogger } from "../support/fakes.js";

/**
 * Opt-in smoke test against the real site: `npm run test:live` (sets HN_LIVE=1).
 * Makes exactly one request to news.ycombinator.com.
 */
describe("live: news.ycombinator.com", () => {
  it("fetches and parses 30 well-formed entries within 3 s (fresh path)", async () => {
    const container = createContainer(loadConfig({ ...process.env, HN_DB_PATH: ":memory:" }), {
      logger: silentLogger,
      db: openDatabase(":memory:"),
    });

    const start = performance.now();
    const result = await container.getEntries.execute({ refresh: true, interface: "cli" });
    const elapsed = performance.now() - start;
    container.close();

    console.info(`live fresh request: ${elapsed.toFixed(0)} ms`);
    expect(result.dataSource).toBe("fresh");
    expect(result.entries).toHaveLength(30);
    expect(result.entries.map((e) => e.rank)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    for (const entry of result.entries) {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.points).toBeGreaterThanOrEqual(0);
      expect(entry.comments).toBeGreaterThanOrEqual(0);
    }
    expect(elapsed).toBeLessThan(3000);
  }, 10_000);
});

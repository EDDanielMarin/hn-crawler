import { describe, expect, it } from "vitest";
import { applyFilter, listFilters } from "../../src/domain/filters.js";
import { CheerioFrontPageParser } from "../../src/infrastructure/hn/cheerio-front-page-parser.js";
import { readFixture, REAL_FRONT_PAGE } from "../support/fixtures.js";
import { createTestContext } from "../support/harness.js";

/** Average duration in ms of `fn` over `runs` iterations, after a warm-up. */
async function averageMs(fn: () => unknown, runs: number): Promise<number> {
  for (let i = 0; i < 10; i++) await fn();
  const start = performance.now();
  for (let i = 0; i < runs; i++) await fn();
  return (performance.now() - start) / runs;
}

/**
 * Performance goals. Thresholds are regression guards (they catch order-of-
 * magnitude slowdowns, not machine noise: parse time varies 5-14 ms on a dev laptop under load); the
 * measured values are printed so regressions are visible before they fail the build.
 */
describe("performance", () => {
  const html = readFixture(REAL_FRONT_PAGE);
  const parser = new CheerioFrontPageParser();

  it("filters 30 entries with every filter in well under 1 ms", async () => {
    const entries = parser.parse(html);
    const avg = await averageMs(() => listFilters().map((f) => applyFilter(entries, f)), 1000);

    console.info(`applyFilter (all filters): ${avg.toFixed(4)} ms`);
    expect(avg).toBeLessThan(1);
  });

  it("parses the real front page in under 50 ms on average", async () => {
    const avg = await averageMs(() => parser.parse(html), 100);

    console.info(`parse front page: ${avg.toFixed(2)} ms`);
    expect(avg).toBeLessThan(50);
  });

  it("serves a cached, filtered request end-to-end in under 100 ms", async () => {
    const { container } = createTestContext();
    await container.getEntries.execute({ interface: "api" }); // warm the cache

    const avg = await averageMs(
      () => container.getEntries.execute({ filter: "long-titles", interface: "api" }),
      100,
    );
    container.close();

    console.info(`cached GetEntries: ${avg.toFixed(2)} ms`);
    expect(avg).toBeLessThan(100);
  });
});

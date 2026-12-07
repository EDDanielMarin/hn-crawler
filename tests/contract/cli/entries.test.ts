import { afterEach, describe, expect, it } from "vitest";
import { SourceUnavailableError } from "../../../src/domain/errors.js";
import { FakeFetcher } from "../../support/fakes.js";
import { readFixture, REAL_FRONT_PAGE } from "../../support/fixtures.js";
import { createTestContext, runCliCapture, type TestContext } from "../../support/harness.js";

interface EntriesJson {
  filter: string;
  fetchedAt: string;
  dataSource: string;
  count: number;
  entries: { rank: number; title: string; points: number; comments: number; wordCount: number }[];
}

describe("CLI: hn-crawler entries", () => {
  let ctx: TestContext;
  afterEach(() => {
    ctx.container.close();
  });

  it("prints a table with a summary line and 30 rows", async () => {
    ctx = createTestContext();

    const { code, stdout, stderr } = await runCliCapture(ctx.container, ["entries"]);

    expect(code).toBe(0);
    expect(stderr).toBe("");
    expect(stdout).toMatch(
      /^filter: none · 30 entries · source: fresh \(fetched 2026-12-06T12:00:00.000Z\)/,
    );
    expect(stdout).toMatch(/#\s+Title\s+Points\s+Comments\s+Words/);
    const rows = stdout.split("\n").filter((line) => /^\s*\d+\s{2}/.test(line));
    expect(rows).toHaveLength(30);
    expect(rows[0]).toMatch(/^\s*1\s+Making open-source models .*\s+775\s+289\s+8$/);
  });

  it("prints the EntriesResponse JSON body with --json", async () => {
    ctx = createTestContext();

    const { code, stdout } = await runCliCapture(ctx.container, ["entries", "--json"]);
    const body = JSON.parse(stdout) as EntriesJson;

    expect(code).toBe(0);
    expect(body).toMatchObject({
      filter: "none",
      fetchedAt: "2026-12-06T12:00:00.000Z",
      dataSource: "fresh",
      count: 30,
    });
    expect(body.entries).toHaveLength(30);
    expect(Object.keys(body.entries[0] ?? {}).sort()).toEqual(
      ["comments", "points", "rank", "title", "wordCount"].sort(),
    );
  });

  it("serves the second call from the cache and honours --refresh", async () => {
    ctx = createTestContext();
    await runCliCapture(ctx.container, ["entries"]);

    const cached = await runCliCapture(ctx.container, ["entries", "--json"]);
    const refreshed = await runCliCapture(ctx.container, ["entries", "--refresh", "--json"]);

    expect((JSON.parse(cached.stdout) as EntriesJson).dataSource).toBe("cache");
    expect((JSON.parse(refreshed.stdout) as EntriesJson).dataSource).toBe("fresh");
  });

  it("exits with code 3 and writes nothing to stdout when the source fails", async () => {
    const fetcher = new FakeFetcher(readFixture(REAL_FRONT_PAGE));
    fetcher.failWith(
      new SourceUnavailableError("https://news.ycombinator.com/ responded with HTTP 503"),
    );
    ctx = createTestContext({ fetcher });

    const { code, stdout, stderr } = await runCliCapture(ctx.container, ["entries"]);

    expect(code).toBe(3);
    expect(stdout).toBe("");
    expect(stderr).toMatch(/HTTP 503/);
  });

  it("exits with code 3 when the page cannot be parsed", async () => {
    ctx = createTestContext({ fetcher: new FakeFetcher("<html></html>") });

    const { code, stderr } = await runCliCapture(ctx.container, ["entries"]);

    expect(code).toBe(3);
    expect(stderr).toMatch(/no entries/i);
  });
});

describe("CLI: hn-crawler entries --filter", () => {
  let ctx: TestContext;
  afterEach(() => {
    ctx.container.close();
  });

  it("applies long-titles: more than 5 words, most comments first", async () => {
    ctx = createTestContext();

    const { code, stdout } = await runCliCapture(ctx.container, [
      "entries",
      "-f",
      "long-titles",
      "--json",
    ]);
    const body = JSON.parse(stdout) as EntriesJson;

    expect(code).toBe(0);
    expect(body.filter).toBe("long-titles");
    expect(body.count).toBe(body.entries.length);
    expect(body.entries.every((e) => e.wordCount > 5)).toBe(true);
    const comments = body.entries.map((e) => e.comments);
    expect(comments).toEqual(comments.toSorted((a, b) => b - a));
  });

  it("shows the filter in the table summary", async () => {
    ctx = createTestContext();

    const { stdout } = await runCliCapture(ctx.container, ["entries", "--filter", "long-titles"]);

    expect(stdout).toMatch(/^filter: long-titles · \d+ entries/);
  });

  it("rejects an unknown filter with exit code 2 listing the valid filters", async () => {
    ctx = createTestContext();

    const { code, stdout, stderr } = await runCliCapture(ctx.container, ["entries", "-f", "foo"]);

    expect(code).toBe(2);
    expect(stdout).toBe("");
    expect(stderr).toMatch(/Unknown filter "foo"/);
    expect(stderr).toMatch(/none, long-titles/);
    expect(ctx.fetcher).toHaveProperty("calls", 0);
  });
});

describe("CLI: hn-crawler entries -f short-titles", () => {
  it("returns titles of five or fewer words, most points first", async () => {
    const ctx = createTestContext();

    const { code, stdout } = await runCliCapture(ctx.container, [
      "entries",
      "-f",
      "short-titles",
      "--json",
    ]);
    const body = JSON.parse(stdout) as EntriesJson;
    ctx.container.close();

    expect(code).toBe(0);
    expect(body.filter).toBe("short-titles");
    expect(body.entries.length).toBeGreaterThan(0);
    expect(body.entries.every((e) => e.wordCount <= 5)).toBe(true);
    const points = body.entries.map((e) => e.points);
    expect(points).toEqual(points.toSorted((a, b) => b - a));
  });
});

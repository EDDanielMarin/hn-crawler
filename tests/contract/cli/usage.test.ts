import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestContext, runCliCapture, type TestContext } from "../../support/harness.js";

interface UsageJson {
  id: number;
  filter: string;
  interface: string;
}

const usageCount = (ctx: TestContext): number =>
  ctx.container.db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM usage_events").get()?.n ??
  -1;

describe("CLI: hn-crawler usage", () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = createTestContext();
    await runCliCapture(ctx.container, ["entries"]);
    await runCliCapture(ctx.container, ["entries", "-f", "long-titles"]);
    await runCliCapture(ctx.container, ["entries", "-f", "short-titles"]);
    await runCliCapture(ctx.container, ["entries", "-f", "foo"]);
  });

  afterEach(() => {
    ctx.container.close();
  });

  it("lists recent usage records in a table, newest first", async () => {
    const { code, stdout } = await runCliCapture(ctx.container, ["usage"]);

    expect(code).toBe(0);
    expect(stdout).toMatch(/^Id\s+Requested at\s+Interface\s+Filter\s+Outcome/);
    const filters = stdout
      .split("\n")
      .slice(1)
      .filter(Boolean)
      .map((line) => line.split(/\s{2,}/)[3]);
    expect(filters).toEqual(["foo", "short-titles", "long-titles", "none"]);
  });

  it("honours --limit and --json", async () => {
    const { stdout } = await runCliCapture(ctx.container, ["usage", "--limit", "2", "--json"]);
    const records = JSON.parse(stdout) as UsageJson[];

    expect(records.map((r) => r.filter)).toEqual(["foo", "short-titles"]);
    expect(records.every((r) => r.interface === "cli")).toBe(true);
  });

  it("prints the summary as JSON", async () => {
    const { code, stdout } = await runCliCapture(ctx.container, ["usage", "summary", "--json"]);

    expect(code).toBe(0);
    expect(JSON.parse(stdout)).toMatchObject({
      total: 4,
      byFilter: { none: 1, "long-titles": 1, "short-titles": 1, foo: 1 },
      byInterface: { cli: 4 },
      byOutcome: { success: 3, error: 1 },
    });
  });

  it("prints a human-readable summary", async () => {
    const { stdout } = await runCliCapture(ctx.container, ["usage", "summary"]);

    expect(stdout).toMatch(/Total requests: 4/);
    expect(stdout).toMatch(/long-titles\s+1/);
    expect(stdout).toMatch(/Cache hit rate: 66\.7%/);
  });

  it.each([["0"], ["501"], ["abc"]])("rejects --limit %s with exit code 2", async (limit) => {
    const { code, stderr } = await runCliCapture(ctx.container, ["usage", "--limit", limit]);

    expect(code).toBe(2);
    expect(stderr).toMatch(/limit/);
  });

  it("rejects an unknown usage view with exit code 2", async () => {
    const { code } = await runCliCapture(ctx.container, ["usage", "everything"]);
    expect(code).toBe(2);
  });

  it("does not record usage queries themselves", async () => {
    await runCliCapture(ctx.container, ["usage"]);
    await runCliCapture(ctx.container, ["usage", "summary"]);

    expect(usageCount(ctx)).toBe(4);
  });
});

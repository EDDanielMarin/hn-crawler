import { describe, expect, it } from "vitest";
import { buildApp } from "../../src/interfaces/http/app.js";
import { FakeFetcher } from "../support/fakes.js";
import { createTestContext, runCliCapture } from "../support/harness.js";

/** Non-domain failures: INTERNAL on both interfaces, still recorded as usage. */
describe("unexpected errors", () => {
  const brokenFetcher = (): FakeFetcher => {
    const fetcher = new FakeFetcher("");
    fetcher.failWith(new TypeError("something nobody anticipated"));
    return fetcher;
  };

  it("HTTP answers 500 INTERNAL without leaking details", async () => {
    const ctx = createTestContext({ fetcher: brokenFetcher() });
    const app = buildApp(ctx.container);

    const res = await app.inject({ method: "GET", url: "/entries" });
    const usage = ctx.container.usageReporter.recent(1);
    await app.close();
    ctx.container.close();

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: "INTERNAL", message: "Internal server error" } });
    expect(usage[0]).toMatchObject({ outcome: "error", errorCode: "INTERNAL" });
  });

  it("CLI exits with code 1", async () => {
    const ctx = createTestContext({ fetcher: brokenFetcher() });

    const { code, stdout, stderr } = await runCliCapture(ctx.container, ["entries"]);
    ctx.container.close();

    expect(code).toBe(1);
    expect(stdout).toBe("");
    expect(stderr).toMatch(/Unexpected error/);
  });

  it("CLI treats unknown commands as invalid input (exit 2) and --help as success", async () => {
    const ctx = createTestContext();

    const unknown = await runCliCapture(ctx.container, ["frobnicate"]);
    const help = await runCliCapture(ctx.container, ["--help"]);
    ctx.container.close();

    expect(unknown.code).toBe(2);
    expect(help.code).toBe(0);
    expect(help.stdout).toMatch(/entries/);
  });
});

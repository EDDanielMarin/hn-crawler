import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../src/interfaces/http/app.js";
import { FakeFetcher } from "../support/fakes.js";
import { createTestContext, runCliCapture, type TestContext } from "../support/harness.js";

const brokenFetcher = (): FakeFetcher => {
  const fetcher = new FakeFetcher("");
  fetcher.failWith(new TypeError("something nobody anticipated"));
  return fetcher;
};

/** Non-domain failures: INTERNAL on both interfaces, still recorded as usage. */
describe("unexpected errors over HTTP", () => {
  let ctx: TestContext;
  let app: FastifyInstance;

  // Building the app (schema compilation) happens in a hook, like the other HTTP suites.
  beforeEach(async () => {
    ctx = createTestContext({ fetcher: brokenFetcher() });
    app = buildApp(ctx.container);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    ctx.container.close();
  });

  it("answers 500 INTERNAL without leaking details and records usage", async () => {
    const res = await app.inject({ method: "GET", url: "/entries" });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: "INTERNAL", message: "Internal server error" } });
    expect(ctx.container.usageReporter.recent(1)[0]).toMatchObject({
      outcome: "error",
      errorCode: "INTERNAL",
    });
  });
});

describe("unexpected errors in the CLI", () => {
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

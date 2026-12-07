import { afterEach, describe, expect, it } from "vitest";
import type { EntriesResult } from "../../src/application/get-entries.js";
import { buildApp } from "../../src/interfaces/http/app.js";
import { createTestContext, runCliCapture, type TestContext } from "../support/harness.js";

/** For the same snapshot, CLI and API return identical entries in identical order. */
describe("CLI ↔ API parity", () => {
  let ctx: TestContext;
  afterEach(() => {
    ctx.container.close();
  });

  const cases: readonly { readonly cliArgs: string[]; readonly url: string }[] = [
    { cliArgs: ["entries", "--json"], url: "/entries" },
    { cliArgs: ["entries", "-f", "long-titles", "--json"], url: "/entries?filter=long-titles" },
    { cliArgs: ["entries", "-f", "short-titles", "--json"], url: "/entries?filter=short-titles" },
  ];

  it.each(cases)("$url matches `hn-crawler $cliArgs`", async ({ cliArgs, url }) => {
    ctx = createTestContext();
    const app = buildApp(ctx.container);

    const cli = await runCliCapture(ctx.container, cliArgs);
    const api = await app.inject({ method: "GET", url });
    await app.close();

    const fromCli = JSON.parse(cli.stdout) as EntriesResult;
    const fromApi = api.json<EntriesResult>();
    expect(fromCli.entries.length).toBeGreaterThan(0);
    expect(fromApi.fetchedAt).toBe(fromCli.fetchedAt);
    expect(fromApi.entries).toEqual(fromCli.entries);
    expect(fromApi.filter).toBe(fromCli.filter);
  });
});

import { describe, expect, it } from "vitest";
import { SourceUnavailableError } from "../../src/domain/errors.js";
import { buildApp } from "../../src/interfaces/http/app.js";
import { FakeFetcher } from "../support/fakes.js";
import { readFixture, REAL_FRONT_PAGE } from "../support/fixtures.js";
import { createTestContext, runCliCapture } from "../support/harness.js";

interface Row {
  filter: string;
  interface: string;
  outcome: string;
  error_code: string | null;
  data_source: string | null;
}

/** Every entries request (success, error, rejected) produces exactly one usage record. */
describe("usage recording across interfaces", () => {
  it("stores exactly one record per request with the right interface and outcome", async () => {
    const fetcher = new FakeFetcher(readFixture(REAL_FRONT_PAGE));
    const ctx = createTestContext({ fetcher });
    const app = buildApp(ctx.container);

    await runCliCapture(ctx.container, ["entries"]);
    await app.inject({ method: "GET", url: "/entries?filter=long-titles" });
    await app.inject({ method: "GET", url: "/entries?filter=short-titles" });
    await runCliCapture(ctx.container, ["entries", "-f", "foo"]);
    fetcher.failWith(new SourceUnavailableError("down"));
    await app.inject({ method: "GET", url: "/entries?refresh=true" });

    // Non-entries endpoints are not tracked.
    await app.inject({ method: "GET", url: "/filters" });
    await app.inject({ method: "GET", url: "/health" });

    const rows = ctx.container.db
      .prepare<[], Row>(
        "SELECT filter, interface, outcome, error_code, data_source FROM usage_events ORDER BY id",
      )
      .all();
    await app.close();
    ctx.container.close();

    expect(rows).toEqual([
      {
        filter: "none",
        interface: "cli",
        outcome: "success",
        error_code: null,
        data_source: "fresh",
      },
      {
        filter: "long-titles",
        interface: "api",
        outcome: "success",
        error_code: null,
        data_source: "cache",
      },
      {
        filter: "short-titles",
        interface: "api",
        outcome: "success",
        error_code: null,
        data_source: "cache",
      },
      {
        filter: "foo",
        interface: "cli",
        outcome: "error",
        error_code: "INVALID_FILTER",
        data_source: null,
      },
      {
        filter: "none",
        interface: "api",
        outcome: "error",
        error_code: "SOURCE_UNAVAILABLE",
        data_source: null,
      },
    ]);
  });
});

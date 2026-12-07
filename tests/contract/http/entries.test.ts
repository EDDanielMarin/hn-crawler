import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { SourceUnavailableError } from "../../../src/domain/errors.js";
import { buildApp } from "../../../src/interfaces/http/app.js";
import { FakeFetcher } from "../../support/fakes.js";
import { readFixture, REAL_FRONT_PAGE } from "../../support/fixtures.js";
import { createTestContext, type TestContext } from "../../support/harness.js";

interface EntriesBody {
  filter: string;
  fetchedAt: string;
  dataSource: string;
  count: number;
  entries: { rank: number }[];
}
interface ErrorBody {
  error: { code: string; message: string };
}

describe("HTTP: GET /entries", () => {
  let fetcher: FakeFetcher;
  let ctx: TestContext;
  let app: FastifyInstance;

  beforeEach(async () => {
    fetcher = new FakeFetcher(readFixture(REAL_FRONT_PAGE));
    ctx = createTestContext({ fetcher });
    app = buildApp(ctx.container);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    ctx.container.close();
  });

  it("returns the 30 entries as an EntriesResponse", async () => {
    const res = await app.inject({ method: "GET", url: "/entries" });
    const body = res.json<EntriesBody>();

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(body).toMatchObject({
      filter: "none",
      fetchedAt: "2026-12-06T12:00:00.000Z",
      dataSource: "fresh",
      count: 30,
    });
    expect(body.entries.map((e) => e.rank)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });

  it("serves from the cache and supports refresh=true", async () => {
    await app.inject({ method: "GET", url: "/entries" });

    const cached = await app.inject({ method: "GET", url: "/entries" });
    const refreshed = await app.inject({ method: "GET", url: "/entries?refresh=true" });

    expect(cached.json<EntriesBody>().dataSource).toBe("cache");
    expect(refreshed.json<EntriesBody>().dataSource).toBe("fresh");
    expect(fetcher.calls).toBe(2);
  });

  it("rejects a malformed refresh parameter with 400 INVALID_INPUT", async () => {
    const res = await app.inject({ method: "GET", url: "/entries?refresh=maybe" });

    expect(res.statusCode).toBe(400);
    expect(res.json<ErrorBody>().error.code).toBe("INVALID_INPUT");
  });

  it("maps an unreachable source to 502 SOURCE_UNAVAILABLE", async () => {
    fetcher.failWith(new SourceUnavailableError("down"));

    const res = await app.inject({ method: "GET", url: "/entries" });

    expect(res.statusCode).toBe(502);
    expect(res.json<ErrorBody>()).toEqual({
      error: { code: "SOURCE_UNAVAILABLE", message: "down" },
    });
  });

  it("maps an unparsable page to 502 SOURCE_UNPARSABLE", async () => {
    fetcher.respondWith("<html></html>");

    const res = await app.inject({ method: "GET", url: "/entries" });

    expect(res.statusCode).toBe(502);
    expect(res.json<ErrorBody>().error.code).toBe("SOURCE_UNPARSABLE");
  });
});

describe("HTTP: GET /health", () => {
  it("reports ok", async () => {
    const ctx = createTestContext();
    const app = buildApp(ctx.container);

    const res = await app.inject({ method: "GET", url: "/health" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
    await app.close();
    ctx.container.close();
  });
});

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../../src/interfaces/http/app.js";
import { createTestContext, type TestContext } from "../../support/harness.js";

interface UsageBody {
  id: number;
  requestedAt: string;
  filter: string;
  interface: string;
  outcome: string;
  errorCode: string | null;
  entriesReturned: number | null;
  durationMs: number;
  dataSource: string | null;
  forcedRefresh: boolean;
}

describe("HTTP: usage endpoints", () => {
  let ctx: TestContext;
  let app: FastifyInstance;

  beforeEach(async () => {
    ctx = createTestContext();
    app = buildApp(ctx.container);
    await app.inject({ method: "GET", url: "/entries" });
    await app.inject({ method: "GET", url: "/entries?filter=long-titles" });
    await app.inject({ method: "GET", url: "/entries?filter=short-titles&refresh=true" });
    await app.inject({ method: "GET", url: "/entries?filter=foo" });
  });

  afterEach(async () => {
    await app.close();
    ctx.container.close();
  });

  it("GET /usage returns UsageRecord[] newest first (default limit 20)", async () => {
    const res = await app.inject({ method: "GET", url: "/usage" });
    const body = res.json<UsageBody[]>();

    expect(res.statusCode).toBe(200);
    expect(body.map((r) => r.filter)).toEqual(["foo", "short-titles", "long-titles", "none"]);
    expect(body[0]).toEqual({
      id: 4,
      requestedAt: "2026-12-06T12:00:00.000Z",
      filter: "foo",
      interface: "api",
      outcome: "error",
      errorCode: "INVALID_FILTER",
      entriesReturned: null,
      durationMs: 0,
      dataSource: null,
      forcedRefresh: false,
    });
    expect(body[1]).toMatchObject({ dataSource: "fresh", forcedRefresh: true, outcome: "success" });
  });

  it("GET /usage?limit=3 caps the result", async () => {
    const res = await app.inject({ method: "GET", url: "/usage?limit=3" });
    expect(res.json<UsageBody[]>()).toHaveLength(3);
  });

  it.each([["0"], ["501"], ["abc"]])(
    "GET /usage?limit=%s returns 400 INVALID_INPUT",
    async (limit) => {
      const res = await app.inject({ method: "GET", url: `/usage?limit=${limit}` });

      expect(res.statusCode).toBe(400);
      expect(res.json<{ error: { code: string } }>().error.code).toBe("INVALID_INPUT");
    },
  );

  it("GET /usage/summary returns the UsageSummary", async () => {
    const res = await app.inject({ method: "GET", url: "/usage/summary" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      total: 4,
      byFilter: { none: 1, "long-titles": 1, "short-titles": 1, foo: 1 },
      byInterface: { api: 4 },
      byOutcome: { success: 3, error: 1 },
      cacheHitRate: 1 / 3,
      avgDurationMs: 0,
    });
  });

  it("does not record usage queries themselves", async () => {
    await app.inject({ method: "GET", url: "/usage" });
    await app.inject({ method: "GET", url: "/usage/summary" });

    const res = await app.inject({ method: "GET", url: "/usage/summary" });
    expect(res.json<{ total: number }>().total).toBe(4);
  });
});

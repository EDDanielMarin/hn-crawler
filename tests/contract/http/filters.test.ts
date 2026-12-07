import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { listFilters } from "../../../src/domain/filters.js";
import { buildApp } from "../../../src/interfaces/http/app.js";
import { createTestContext, type TestContext } from "../../support/harness.js";

interface EntriesBody {
  filter: string;
  entries: { points: number; comments: number; wordCount: number }[];
}
interface ErrorBody {
  error: { code: string; message: string; validFilters?: string[] };
}

describe("HTTP: filters", () => {
  let ctx: TestContext;
  let app: FastifyInstance;

  beforeEach(() => {
    ctx = createTestContext();
    app = buildApp(ctx.container);
  });

  afterEach(async () => {
    await app.close();
    ctx.container.close();
  });

  it("GET /filters returns the filter catalogue", async () => {
    const res = await app.inject({ method: "GET", url: "/filters" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(listFilters().map(({ id, description }) => ({ id, description })));
  });

  it("GET /entries?filter=long-titles returns long titles ordered by comments", async () => {
    const res = await app.inject({ method: "GET", url: "/entries?filter=long-titles" });
    const body = res.json<EntriesBody>();

    expect(res.statusCode).toBe(200);
    expect(body.filter).toBe("long-titles");
    expect(body.entries.every((e) => e.wordCount > 5)).toBe(true);
    const comments = body.entries.map((e) => e.comments);
    expect(comments).toEqual(comments.toSorted((a, b) => b - a));
  });

  it("GET /entries?filter=foo returns 400 INVALID_FILTER with the valid filters", async () => {
    const res = await app.inject({ method: "GET", url: "/entries?filter=foo" });
    const body = res.json<ErrorBody>();

    expect(res.statusCode).toBe(400);
    expect(body.error.code).toBe("INVALID_FILTER");
    expect(body.error.validFilters).toEqual(listFilters().map((f) => f.id));
  });
});

describe("HTTP: GET /entries?filter=short-titles", () => {
  it("returns titles of five or fewer words ordered by points", async () => {
    const ctx = createTestContext();
    const app = buildApp(ctx.container);

    const res = await app.inject({ method: "GET", url: "/entries?filter=short-titles" });
    const body = res.json<EntriesBody>();
    await app.close();
    ctx.container.close();

    expect(res.statusCode).toBe(200);
    expect(body.filter).toBe("short-titles");
    expect(body.entries.every((e) => e.wordCount <= 5)).toBe(true);
    const points = body.entries.map((e) => e.points);
    expect(points).toEqual(points.toSorted((a, b) => b - a));
  });
});

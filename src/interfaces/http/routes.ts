import type { FastifyInstance } from "fastify";
import type { Container } from "../../container.js";
import { filterInfos } from "../filter-info.js";
import { entriesResponseSchema, errorSchema, filterInfoListSchema } from "./schemas.js";

interface EntriesQuery {
  filter: string;
  refresh: boolean;
}

/** Thin HTTP adapter: every route delegates to the shared application services. */
export function registerRoutes(app: FastifyInstance, container: Container): void {
  app.get<{ Querystring: EntriesQuery }>(
    "/entries",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            // Plain string on purpose: the use case validates it so rejections are tracked
            // exactly like CLI rejections.
            filter: { type: "string", default: "none" },
            refresh: { type: "boolean", default: false },
          },
          additionalProperties: false,
        },
        response: { 200: entriesResponseSchema, 400: errorSchema, 502: errorSchema },
      },
    },
    (request) =>
      container.getEntries.execute({
        interface: "api",
        filter: request.query.filter,
        refresh: request.query.refresh,
      }),
  );

  app.get("/filters", { schema: { response: { 200: filterInfoListSchema } } }, () => filterInfos());

  app.get(
    "/health",
    {
      schema: {
        response: {
          200: { type: "object", required: ["status"], properties: { status: { const: "ok" } } },
        },
      },
    },
    () => ({ status: "ok" as const }),
  );
}

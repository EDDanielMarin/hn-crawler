import type { FastifyInstance } from "fastify";
import type { Container } from "../../container.js";
import { entriesResponseSchema, errorSchema } from "./schemas.js";

interface EntriesQuery {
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
          properties: { refresh: { type: "boolean", default: false } },
          additionalProperties: false,
        },
        response: { 200: entriesResponseSchema, 400: errorSchema, 502: errorSchema },
      },
    },
    (request) => container.getEntries.execute({ refresh: request.query.refresh }),
  );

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

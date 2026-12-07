/** JSON schemas for HTTP request validation and response serialization. */

export const entrySchema = {
  type: "object",
  required: ["rank", "title", "points", "comments", "wordCount"],
  properties: {
    rank: { type: "integer", minimum: 1, maximum: 30 },
    title: { type: "string" },
    points: { type: "integer", minimum: 0 },
    comments: { type: "integer", minimum: 0 },
    wordCount: { type: "integer", minimum: 0 },
  },
} as const;

export const entriesResponseSchema = {
  type: "object",
  required: ["filter", "fetchedAt", "dataSource", "count", "entries"],
  properties: {
    filter: { type: "string" },
    fetchedAt: { type: "string", format: "date-time" },
    dataSource: { type: "string", enum: ["fresh", "cache"] },
    count: { type: "integer" },
    entries: { type: "array", items: entrySchema },
  },
} as const;

export const errorSchema = {
  type: "object",
  required: ["error"],
  properties: {
    error: {
      type: "object",
      required: ["code", "message"],
      properties: {
        code: { type: "string" },
        message: { type: "string" },
        validFilters: { type: "array", items: { type: "string" } },
      },
    },
  },
} as const;

export const filterInfoListSchema = {
  type: "array",
  items: {
    type: "object",
    required: ["id", "description"],
    properties: { id: { type: "string" }, description: { type: "string" } },
  },
} as const;

const nullable = <T extends string>(type: T) => ({ type: [type, "null"] }) as const;

export const usageRecordListSchema = {
  type: "array",
  items: {
    type: "object",
    required: [
      "id",
      "requestedAt",
      "filter",
      "interface",
      "outcome",
      "durationMs",
      "forcedRefresh",
    ],
    properties: {
      id: { type: "integer" },
      requestedAt: { type: "string", format: "date-time" },
      filter: { type: "string" },
      interface: { type: "string", enum: ["cli", "api"] },
      outcome: { type: "string", enum: ["success", "error"] },
      errorCode: nullable("string"),
      entriesReturned: nullable("integer"),
      durationMs: { type: "number" },
      dataSource: nullable("string"),
      forcedRefresh: { type: "boolean" },
    },
  },
} as const;

const countsSchema = { type: "object", additionalProperties: { type: "integer" } } as const;

export const usageSummarySchema = {
  type: "object",
  required: ["total", "byFilter", "byInterface", "byOutcome", "cacheHitRate", "avgDurationMs"],
  properties: {
    total: { type: "integer" },
    byFilter: countsSchema,
    byInterface: countsSchema,
    byOutcome: countsSchema,
    cacheHitRate: { type: "number", minimum: 0, maximum: 1 },
    avgDurationMs: { type: "number" },
  },
} as const;

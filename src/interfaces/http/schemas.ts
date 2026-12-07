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

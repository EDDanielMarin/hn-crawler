import { InvalidInputError } from "../domain/errors.js";
import type { UsageRecord, UsageSummary } from "../domain/usage.js";
import type { UsageReader } from "./ports.js";

export const DEFAULT_USAGE_LIMIT = 20;
export const MAX_USAGE_LIMIT = 500;

/** Read-only queries over recorded usage, shared by the CLI and the HTTP API. */
export class UsageReporter {
  constructor(private readonly usage: UsageReader) {}

  recent(limit: number = DEFAULT_USAGE_LIMIT): UsageRecord[] {
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_USAGE_LIMIT) {
      throw new InvalidInputError(
        "limit",
        `Invalid limit: expected an integer between 1 and ${MAX_USAGE_LIMIT}`,
      );
    }
    return this.usage.recent(limit);
  }

  summary(): UsageSummary {
    return this.usage.summary();
  }
}

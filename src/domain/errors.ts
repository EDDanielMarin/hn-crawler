/**
 * Domain errors carry a stable machine-readable `code`. Delivery adapters (CLI, HTTP) map these
 * codes to exit codes / HTTP statuses, and usage tracking stores them as `error_code`.
 */
export type DomainErrorCode =
  "INVALID_FILTER" | "INVALID_INPUT" | "SOURCE_UNAVAILABLE" | "SOURCE_UNPARSABLE";

export abstract class DomainError extends Error {
  abstract readonly code: DomainErrorCode;

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class InvalidFilterError extends DomainError {
  readonly code = "INVALID_FILTER";

  constructor(
    readonly requested: string,
    readonly validFilters: readonly string[],
  ) {
    super(`Unknown filter "${requested}". Valid filters: ${validFilters.join(", ")}`);
  }
}

export class InvalidInputError extends DomainError {
  readonly code = "INVALID_INPUT";

  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

export class SourceUnavailableError extends DomainError {
  readonly code = "SOURCE_UNAVAILABLE";
}

export class SourceUnparsableError extends DomainError {
  readonly code = "SOURCE_UNPARSABLE";
}

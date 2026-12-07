import { DomainError, type DomainErrorCode } from "../../domain/errors.js";

/** Process exit codes. */
export const EXIT = { ok: 0, unexpected: 1, invalidInput: 2, sourceError: 3 } as const;

const EXIT_BY_CODE: Record<DomainErrorCode, number> = {
  INVALID_FILTER: EXIT.invalidInput,
  INVALID_INPUT: EXIT.invalidInput,
  SOURCE_UNAVAILABLE: EXIT.sourceError,
  SOURCE_UNPARSABLE: EXIT.sourceError,
};

export function exitCodeFor(error: unknown): number {
  return error instanceof DomainError ? EXIT_BY_CODE[error.code] : EXIT.unexpected;
}

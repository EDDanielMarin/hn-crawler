import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { DomainError, InvalidFilterError, type DomainErrorCode } from "../../domain/errors.js";

const STATUS_BY_CODE: Record<DomainErrorCode, number> = {
  INVALID_FILTER: 400,
  INVALID_INPUT: 400,
  SOURCE_UNAVAILABLE: 502,
  SOURCE_UNPARSABLE: 502,
};

interface ErrorBody {
  error: { code: string; message: string; validFilters?: readonly string[] };
}

/**
 * Maps errors to the API's `Error` body: domain errors by code,
 * Fastify schema-validation failures to 400 INVALID_INPUT, anything else to 500 INTERNAL.
 */
export function errorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
): FastifyReply {
  if (error instanceof DomainError) {
    const body: ErrorBody = { error: { code: error.code, message: error.message } };
    if (error instanceof InvalidFilterError) body.error.validFilters = error.validFilters;
    return reply.status(STATUS_BY_CODE[error.code]).send(body);
  }

  if ("code" in error && error.code === "FST_ERR_VALIDATION") {
    return reply
      .status(400)
      .send({ error: { code: "INVALID_INPUT", message: error.message } } satisfies ErrorBody);
  }

  request.log.error({ err: error }, "unexpected error");
  return reply
    .status(500)
    .send({ error: { code: "INTERNAL", message: "Internal server error" } } satisfies ErrorBody);
}

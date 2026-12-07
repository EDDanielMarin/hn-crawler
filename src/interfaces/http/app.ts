import Fastify, { type FastifyBaseLogger, type FastifyInstance } from "fastify";
import type { Container } from "../../container.js";
import { errorHandler } from "./error-handler.js";
import { registerRoutes } from "./routes.js";

/** Builds the Fastify application on top of the shared container (no socket is opened). */
export function buildApp(container: Container): FastifyInstance {
  const loggerInstance: FastifyBaseLogger = container.logger;
  const app = Fastify({ loggerInstance });
  app.setErrorHandler(errorHandler);
  registerRoutes(app, container);
  return app;
}

export interface RunningServer {
  readonly address: string;
  /** Stops accepting connections, then releases the container's resources. Safe to detach. */
  readonly stop: () => Promise<void>;
}

/**
 * Starts listening on the configured host (`localhost` unless HOST says otherwise). Process
 * concerns (signals, exit) are left to the caller, so this adapter has no global side effects.
 */
export async function startServer(container: Container, port: number): Promise<RunningServer> {
  const app = buildApp(container);
  const address = await app.listen({ port, host: container.config.host });

  return {
    address,
    stop: async () => {
      await app.close();
      container.close();
    },
  };
}

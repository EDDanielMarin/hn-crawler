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

/** Starts listening and wires graceful shutdown; resolves with the listening address. */
export async function startServer(container: Container, port: number): Promise<string> {
  const app = buildApp(container);
  const address = await app.listen({ port, host: "localhost" });

  const shutdown = (): void => {
    void app.close().finally(() => {
      container.close();
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  return address;
}

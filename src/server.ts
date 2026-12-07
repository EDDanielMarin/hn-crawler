import { loadConfig } from "./config.js";
import { createContainer } from "./container.js";
import { startServer } from "./interfaces/http/app.js";
import { stopOnSignals } from "./process-signals.js";

const container = createContainer(loadConfig(process.env));
const server = await startServer(container, container.config.port);
stopOnSignals(server.stop);

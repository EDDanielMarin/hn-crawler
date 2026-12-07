import { loadConfig } from "./config.js";
import { createContainer } from "./container.js";
import { startServer } from "./interfaces/http/app.js";

const container = createContainer(loadConfig(process.env));
await startServer(container, container.config.port);

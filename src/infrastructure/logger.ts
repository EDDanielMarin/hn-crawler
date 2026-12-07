import { pino, type Logger as PinoLogger } from "pino";
import type { LogLevel } from "../config.js";

/**
 * Structured JSON logger writing to stderr (fd 2), so CLI stdout stays machine-readable.
 */
export function createLogger(level: LogLevel): PinoLogger {
  return pino({ level, base: { app: "hn-crawler" } }, pino.destination({ fd: 2, sync: true }));
}

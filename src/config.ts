const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export interface AppConfig {
  readonly hnUrl: string;
  readonly cacheTtlSeconds: number;
  readonly fetchTimeoutMs: number;
  readonly dbPath: string;
  readonly host: string;
  readonly port: number;
  readonly logLevel: LogLevel;
}

type Env = Readonly<Record<string, string | undefined>>;

function integer(env: Env, name: string, fallback: number, min: number, max: number): number {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${name}="${raw}": expected an integer between ${min} and ${max}`);
  }
  return value;
}

function url(env: Env, name: string, fallback: string): string {
  const raw = env[name] ?? fallback;
  if (!URL.canParse(raw)) throw new Error(`Invalid ${name}="${raw}": expected an absolute URL`);
  return raw;
}

function nonEmpty(env: Env, name: string, fallback: string): string {
  const raw = env[name] ?? fallback;
  if (raw.trim() === "") throw new Error(`Invalid ${name}="${raw}": expected a non-empty value`);
  return raw;
}

function logLevel(env: Env, name: string, fallback: LogLevel): LogLevel {
  const raw = env[name] ?? fallback;
  const level = LOG_LEVELS.find((candidate) => candidate === raw);
  if (level === undefined) {
    throw new Error(`Invalid ${name}="${raw}": expected one of ${LOG_LEVELS.join(", ")}`);
  }
  return level;
}

/** Reads and validates configuration from environment variables, applying defaults. */
export function loadConfig(env: Env): AppConfig {
  return {
    hnUrl: url(env, "HN_URL", "https://news.ycombinator.com/"),
    cacheTtlSeconds: integer(env, "HN_CACHE_TTL_SECONDS", 60, 0, 86_400),
    fetchTimeoutMs: integer(env, "HN_FETCH_TIMEOUT_MS", 5000, 1, 60_000),
    dbPath: env.HN_DB_PATH ?? "data/hn-crawler.db",
    host: nonEmpty(env, "HOST", "localhost"),
    port: integer(env, "PORT", 3000, 0, 65_535),
    logLevel: logLevel(env, "LOG_LEVEL", "info"),
  };
}

import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";

describe("loadConfig", () => {
  it("applies defaults when variables are not set", () => {
    expect(loadConfig({})).toEqual({
      hnUrl: "https://news.ycombinator.com/",
      cacheTtlSeconds: 60,
      fetchTimeoutMs: 5000,
      dbPath: "data/hn-crawler.db",
      host: "localhost",
      port: 3000,
      logLevel: "info",
    });
  });

  it("reads overrides from the environment", () => {
    const config = loadConfig({
      HN_URL: "http://localhost:8080/",
      HN_CACHE_TTL_SECONDS: "0",
      HN_FETCH_TIMEOUT_MS: "1500",
      HN_DB_PATH: ":memory:",
      HOST: "0.0.0.0",
      PORT: "8081",
      LOG_LEVEL: "warn",
    });

    expect(config).toMatchObject({
      hnUrl: "http://localhost:8080/",
      cacheTtlSeconds: 0,
      fetchTimeoutMs: 1500,
      dbPath: ":memory:",
      host: "0.0.0.0",
      port: 8081,
      logLevel: "warn",
    });
  });

  it.each([
    ["HN_CACHE_TTL_SECONDS", "abc"],
    ["HN_CACHE_TTL_SECONDS", "-1"],
    ["HN_FETCH_TIMEOUT_MS", "0"],
    ["PORT", "70000"],
    ["PORT", "1.5"],
  ])("rejects invalid %s=%s", (name, value) => {
    expect(() => loadConfig({ [name]: value })).toThrow(name);
  });

  it("rejects an invalid URL, host and log level", () => {
    expect(() => loadConfig({ HN_URL: "not a url" })).toThrow("HN_URL");
    expect(() => loadConfig({ HOST: " " })).toThrow("HOST");
    expect(() => loadConfig({ LOG_LEVEL: "loud" })).toThrow("LOG_LEVEL");
  });
});

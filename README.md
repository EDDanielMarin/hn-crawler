# hn-crawler

A crawler that scrapes the first 30 entries of [Hacker News](https://news.ycombinator.com/)
(rank, title, points, comments), filters them by title length, and records usage data for every
request. Available as a **CLI** and as an **HTTP API** that share the same core.

| Filter         | Keeps                             | Ordered by           |
| -------------- | --------------------------------- | -------------------- |
| `none`         | all 30 entries                    | rank                 |
| `long-titles`  | titles with **more than 5** words | comments, most first |
| `short-titles` | titles with **5 or fewer** words  | points, most first   |

Words are space-separated tokens containing at least one letter or digit, so symbols don't count:
`This is - a self-explained example` → **5** words. Ties keep front-page order.

## Requirements

- Node.js **≥ 22.12** and npm (`.nvmrc` pins 22: `nvm use`)
- Nothing else: usage data goes to an embedded SQLite file created automatically in `data/`
- Or only Docker: see [Docker](#docker)

## Quick start

```bash
npm install
npm test                          # offline test suite (~1 s)
npm run cli -- entries -f long-titles
```

## CLI

Run with `npm run cli -- <command>` (TypeScript via tsx), or build once and use the binary:

```bash
npm run build
node dist/cli.js <command>        # or: npm link && hn-crawler <command>
```

| Command                               | Description                                                           |
| ------------------------------------- | --------------------------------------------------------------------- |
| `entries [-f <filter>] [-r] [--json]` | front-page entries; `-r/--refresh` skips the cache                    |
| `filters [--json]`                    | list available filters                                                |
| `usage [--limit <n>] [--json]`        | most recent usage records (default 20, max 500)                       |
| `usage summary [--json]`              | totals per filter / interface / outcome, cache hit rate, avg duration |
| `serve [--port <n>]`                  | start the HTTP API                                                    |

```text
$ npm run cli -- entries -f short-titles
filter: short-titles · 2 entries · source: cache (fetched 2026-12-07T01:58:53.237Z)

 #  Title                      Points  Comments  Words
16  How Hot Are Mitochondria?     308       117      4
14  "ARR" Stands for "Fraud"       66        19      4
```

Data goes to stdout and messages to stderr. `--json` prints exactly the API's response body.
Exit codes: `0` ok · `2` invalid input (e.g. unknown filter) · `3` source unreachable or unparsable
· `1` unexpected error.

## HTTP API

```bash
npm run serve                     # or: npm run build && npm start   (PORT defaults to 3000)
```

| Endpoint                                  | Description                           |
| ----------------------------------------- | ------------------------------------- |
| `GET /entries?filter=<id>&refresh=<bool>` | entries (`filter` defaults to `none`) |
| `GET /filters`                            | filter catalogue                      |
| `GET /usage?limit=<n>`                    | recent usage records, newest first    |
| `GET /usage/summary`                      | aggregated usage                      |
| `GET /health`                             | liveness probe                        |

```bash
curl "localhost:3000/entries?filter=long-titles"
curl "localhost:3000/usage/summary"
```

Errors share one shape — `{"error": {"code", "message"}}` — with `400 INVALID_FILTER` (plus
`validFilters`), `400 INVALID_INPUT`, `502 SOURCE_UNAVAILABLE` / `SOURCE_UNPARSABLE` and
`500 INTERNAL`.

## Docker

One image runs both interfaces: with no arguments it starts the API, otherwise the arguments go
to the CLI. A named volume keeps the SQLite file, so usage data and the cache are shared between
runs.

```bash
docker build -t hn-crawler .

# API on http://localhost:3000 (stop with Ctrl+C or `docker stop`)
docker run --rm -p 3000:3000 -v hn-data:/app/data hn-crawler

# CLI
docker run --rm -v hn-data:/app/data hn-crawler entries --filter long-titles
docker run --rm -v hn-data:/app/data hn-crawler usage summary
```

The image is multi-stage (compiler toolchain and dev dependencies stay in the build stage), runs as
the non-root `node` user, declares a health check on `/health`, and sets `HOST=0.0.0.0` so the API
is reachable through the published port.

## Usage data

Every `entries` request (CLI or API; successful, failed or rejected) stores one row in
`usage_events` with: request timestamp, requested filter (raw), interface, outcome, error code,
entries returned, duration, whether the data came from a fresh download or the cache, and whether
a refresh was forced. Inspect it with `usage` / `usage summary` or `GET /usage[/summary]`, or open
`data/hn-crawler.db` with any SQLite client.

## Configuration

| Variable               | Default                         | Meaning                                                        |
| ---------------------- | ------------------------------- | -------------------------------------------------------------- |
| `HN_CACHE_TTL_SECONDS` | `60`                            | reuse a downloaded page for this long (`0` disables the cache) |
| `HN_FETCH_TIMEOUT_MS`  | `5000`                          | timeout of the single page request                             |
| `HN_DB_PATH`           | `data/hn-crawler.db`            | SQLite file (`:memory:` for a throwaway run)                   |
| `HOST`                 | `localhost`                     | API listen address (`0.0.0.0` in the Docker image)             |
| `PORT`                 | `3000`                          | API port                                                       |
| `LOG_LEVEL`            | `info`                          | pino level; logs are JSON on stderr                            |
| `HN_URL`               | `https://news.ycombinator.com/` | page to crawl                                                  |

## Testing

| Command                 | What it runs                                                    |
| ----------------------- | --------------------------------------------------------------- |
| `npm test`              | unit, integration and contract tests — offline, deterministic   |
| `npm run test:perf`     | timing checks (parse, filter, cached request), run in isolation |
| `npm run test:live`     | one real request to Hacker News (opt-in)                        |
| `npm run test:coverage` | coverage report (domain and application: 100%)                  |
| `npm run check`         | typecheck + lint + format + tests + perf — the CI gate          |

Tests run against a real front page captured on 2026-12-06 and a hand-crafted page of edge cases
(job posts, `discuss`, `1,234 comments`, symbol-only and emoji tokens, the brief's example).

## Project structure

```text
src/
  domain/          Entry, countWords, filter registry, usage records, errors (pure)
  application/     GetEntries, TrackedGetEntries (usage decorator), UsageReporter, ports
  infrastructure/  fetcher, Cheerio parser, SQLite stores, logger, clock
  interfaces/      cli/ (Commander, one module per command) and http/ (Fastify) — thin adapters
  container.ts     composition root (Pure DI) shared by both interfaces
  cli.ts server.ts entry points: environment, exit codes, signal handling
Dockerfile         multi-stage image: API by default, CLI with arguments
tests/             unit · integration · contract · perf · live · fixtures
docs/DECISIONS.md  key design decisions, DI and SOLID, trade-offs
.github/workflows  CI: npm run check + build on Node 22 and 24, Docker image smoke test
```

## Known limits

Deliberate for the scope of this exercise (details in [`docs/DECISIONS.md`](docs/DECISIONS.md#11-known-limits-deliberate-for-the-scope-of-this-exercise)):

- usage data is kept forever (no retention policy yet);
- the API has no authentication or rate limiting and listens on `localhost` by default (`HOST`
  changes it, as the Docker image does);
- a change in Hacker News markup makes requests fail with `SOURCE_UNPARSABLE` instead of
  returning wrong data;
- the cache is shared through the local SQLite file, not across machines.

## Design decisions

See [`docs/DECISIONS.md`](docs/DECISIONS.md) for the reasoning behind the architecture, scraping
approach, word-count rule, filter design, dependency injection and SOLID, storage, caching, usage
fields and testing strategy.

## How this was built

Test-first, in small incremental commits (see `git log`): every commit typechecks, lints and
passes its tests, and CI runs the full gate on each push.

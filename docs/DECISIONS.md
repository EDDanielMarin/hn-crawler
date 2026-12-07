# Design decisions

A condensed record of the key decisions behind the crawler, with the alternatives considered.

## 1. Language and runtime — TypeScript 6 (strict) on Node.js 22

- **Why**: my strongest language; strict typing plus `noUncheckedIndexedAccess` and
  `exactOptionalPropertyTypes` catch scraping edge cases (missing nodes, absent numbers) at
  compile time. Node 22 brings native `fetch`, `AbortSignal.timeout` and `Array#toSorted`.
- **Trade-off**: TypeScript 7 (native compiler) exists, but `typescript-eslint` does not support it
  yet and linting is part of the quality gate, so 6.0 is pinned.

## 2. Architecture — hexagonal, one core, two thin interfaces

```
domain/          pure rules: Entry, countWords, filter registry, usage records, errors
application/     use cases (GetEntries, TrackedGetEntries, UsageReporter), SnapshotProvider, ports
infrastructure/  adapters: HTTP fetcher, Cheerio parser, SQLite stores, logger, clock
interfaces/      delivery: Commander CLI (one module per command) and Fastify API — no business logic
container.ts     composition root: the only place that wires concrete adapters
cli.ts/server.ts entry points: process concerns (env, exit code, SIGINT/SIGTERM)
```

- The CLI and the API are built from the **same container**, so they cannot drift apart; a parity
  test asserts identical output for every filter.
- Every external dependency (network, clock, storage, HTTP client) sits behind a port, so the domain
  and application layers are tested without I/O (100% line and branch coverage).
- **Rejected**: putting logic in route handlers/commands (duplication across two interfaces).

### Dependency injection — Pure DI

Constructor injection plus a single composition root (`createContainer`), without a DI library.
With about ten objects a plain function is simpler, fully type-checked and needs no decorators or
reflection metadata. Tests replace any port through `createContainer(config, overrides)`. The
container exposes only configuration, the logger and application services; the database, clock
and HTTP client stay private to it. Process-level wiring (signal handlers) is injected into the
`serve` command by the entry point, so no adapter registers global listeners.

### SOLID in this codebase

| Principle | Where it shows                                                                                                                                                              |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S**     | `GetEntries` retrieves and filters; `TrackedGetEntries` (a decorator) records usage; parsing, fetching, storage and rendering each live in their own module.                |
| **O**     | New filters are new registry entries; new CLI commands are new modules in `commands/`; tracking wraps the use case instead of modifying it.                                 |
| **L**     | Every adapter honours its port's contract (including errors: fetchers throw `SourceUnavailableError`, parsers `SourceUnparsableError`), so fakes and real ones swap freely. |
| **I**     | Usage storage is split into `UsageRecorder` (write) and `UsageReader` (read); each consumer depends only on the side it uses.                                               |
| **D**     | Application code depends on ports (`SnapshotSource`, `PageFetcher`, `SnapshotStore`, `UsageRecorder`, `Clock`…); only `container.ts` knows SQLite, Cheerio or `fetch`.      |

## 3. Scraping — native fetch + Cheerio (htmlparser2)

- One request per crawl, 5 s timeout, identifying `User-Agent`, **no retries** — polite by design.
- Selectors were verified against the live page: each `tr.athing` row (rank, `span.titleline > a`)
  plus its sibling row's `td.subtext` (`span.score`, the `N comments` link).
- Missing points/comments (job posts, `discuss`) become `0` and the entry is kept; numbers are
  read digits-only so `1,234` and non-breaking spaces work.
- A page with **no entries is an error** (`SOURCE_UNPARSABLE`), never an empty "valid" result, so a
  layout change is noticed instead of silently returning nothing.
- Cheerio runs with htmlparser2 instead of parse5: ~1.8× faster to load HN's simple markup.
- **Rejected**: the official HN API (the brief asks for scraping, and it needs 31 requests); a
  headless browser (the page is server-rendered); regexes over HTML (brittle).

## 4. Word counting

```ts
title.split(/\s+/u).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
```

A token counts when it contains at least one letter or digit, in any script.

| Title                                | Words | Why                                           |
| ------------------------------------ | ----- | --------------------------------------------- |
| `This is - a self-explained example` | 5     | the brief's example: `-` is a symbol          |
| `don't stop`                         | 2     | apostrophes stay inside the word              |
| `C++ 3D v2.0`                        | 3     | letters/digits mixed with symbols still count |
| `a — b \| c & d`                     | 4     | symbol-only tokens are dropped                |
| `🚀 Launch`                          | 1     | emoji-only tokens are not words               |

- **Rejected**: `Intl.Segmenter` (splits `self-explained` into two words, contradicting the brief);
  `\w+` (ASCII-only, splits on hyphens).

## 5. Filters are data

```ts
{ id: "long-titles",  predicate: (e) => e.wordCount > 5,  orderBy: { field: "comments", direction: "desc" } }
{ id: "short-titles", predicate: (e) => e.wordCount <= 5, orderBy: { field: "points",   direction: "desc" } }
```

- One generic `applyFilter` (filter + stable sort, O(n log n)); ties keep front-page rank order so
  output is deterministic. Adding a filter is adding one object — the `short-titles` commit touched
  only the registry.
- `> 5` and `<= 5` share one threshold constant, so every entry belongs to exactly one filter (a
  test checks the partition on the real page).
- **Assumption**: "ordered by" means descending (most comments / most points first).

## 6. Storage — SQLite (better-sqlite3)

- Embedded, zero-setup for reviewers, queryable with SQL for the usage summary, very fast
  synchronous API. WAL mode lets the CLI and a running server share the file.
- Two tables: `usage_events` (one row per request) and `snapshots` (the cache, last 10 kept).
- **Rejected**: `node:sqlite` (still prints an experimental warning on Node 22); JSON files (no
  queries, unsafe concurrent writes); Redis/PostgreSQL (external services to install).

## 7. Cache — persisted snapshots, 60 s TTL, single-flight

- Filtering is cheap, so only the parsed page (snapshot) is cached; every filter runs on it.
- The snapshot is stored in SQLite, so the **CLI benefits too** (each CLI call is a new process —
  an in-memory cache would only help the server).
- Concurrent requests that find the cache stale share **one** in-flight download.
- `--refresh` / `?refresh=true` bypasses the cache. Cached requests take ~0.2 ms in-process.

## 8. Usage tracking

Each `entries` request — success, source error or rejected filter, from the CLI or the API —
stores exactly one record:

| Field                             | Purpose                                                                                        |
| --------------------------------- | ---------------------------------------------------------------------------------------------- |
| `requested_at`, `filter`          | required by the brief; the filter is stored **raw**, so rejected values like `foo` are visible |
| `interface`                       | `cli` or `api`                                                                                 |
| `outcome`, `error_code`           | success / error and why (`INVALID_FILTER`, `SOURCE_UNAVAILABLE`, …)                            |
| `entries_returned`, `duration_ms` | what the user got and how long it took                                                         |
| `data_source`, `forced_refresh`   | crawler behaviour: fresh download vs cache, and whether the user forced it                     |

- Tracking is a decorator (`TrackedGetEntries`) around the use case, so the timing and recording
  policy can change without touching retrieval and filtering.
- Filter validation happens in the use case (not in the CLI parser or the HTTP schema) precisely so
  that rejected requests are recorded the same way on both interfaces.
- A failure to write usage **never breaks the response**; it is logged as a warning.
- `usage` / `GET /usage` and `usage summary` / `GET /usage/summary` expose the data (per-filter,
  per-interface and per-outcome counts, cache hit rate, average duration).

## 9. Testing strategy

- **Offline and deterministic** by default: the real front page (captured 2026-12-06) and a
  hand-crafted edge-case page are fixtures; fetcher and clock are fakes.
- Layers: unit (domain, parser, use cases) → integration (SQLite on `:memory:`) → contract (CLI
  in-process and API via `fastify.inject()`).
- Opt-in suites: `test:live` (one real request) and `test:perf` (timings, run alone so parallel
  workers cannot skew them; part of `npm run check`).
- Tests were written before the code they cover (red → green).

## 10. Process

- Small Conventional Commits, one feature slice at a time; **every commit** passes typecheck, lint
  and tests, so `git bisect` works across the whole history.
- CI (GitHub Actions) runs `npm run check` and the build on Node 22 and 24 for every push and PR.
  A second job builds the Docker image and smoke-tests the CLI and the API inside it.
- **One Docker image, not one per interface**: the CLI and the API are the same program sharing
  an embedded SQLite file, so separate images would only mean two containers writing to one file
  through a volume. The image is multi-stage (the native-module toolchain stays in the build
  stage), runs as a non-root user, has a health check, and starts the API unless given CLI
  arguments. It sets `HOST=0.0.0.0`; outside Docker the API still defaults to `localhost`.
- Every requirement of the brief has automated tests; the opt-in live test checks the real site.

## 11. Known limits (deliberate, for the scope of this exercise)

- **Usage retention**: `usage_events` grows without bound. A production version would add a
  retention window (e.g. delete rows older than N days) or roll-ups.
- **No authentication or rate limiting** on the API: it listens on `localhost` by default and is
  meant for a single local operator (in Docker, only through the published port). Exposing it
  would need both (e.g. `@fastify/rate-limit`).
- **Scraping is layout-dependent**: a markup change makes requests fail loudly with
  `SOURCE_UNPARSABLE` (by design) rather than return wrong data; the live test detects it early.
- **Single process cache**: the snapshot cache lives in SQLite, shared by CLI and API on one
  machine; several API instances would need a shared store (e.g. Redis) instead.

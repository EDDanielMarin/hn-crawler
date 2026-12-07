import { beforeEach, describe, expect, it } from "vitest";
import type { Snapshot, SnapshotStore } from "../../../src/application/ports.js";
import { SnapshotProvider } from "../../../src/application/snapshot-provider.js";
import { SourceUnavailableError } from "../../../src/domain/errors.js";
import { CheerioFrontPageParser } from "../../../src/infrastructure/hn/cheerio-front-page-parser.js";
import { DeferredFetcher, FakeClock, FakeFetcher } from "../../support/fakes.js";
import { EDGE_CASES, readFixture } from "../../support/fixtures.js";

class InMemorySnapshotStore implements SnapshotStore {
  saved: Snapshot[] = [];
  latest(): Snapshot | null {
    return this.saved.at(-1) ?? null;
  }
  save(snapshot: Snapshot): void {
    this.saved.push(snapshot);
  }
}

const TTL_MS = 60_000;
const html = readFixture(EDGE_CASES);

describe("SnapshotProvider", () => {
  let store: InMemorySnapshotStore;
  let clock: FakeClock;
  let fetcher: FakeFetcher;
  let provider: SnapshotProvider;

  beforeEach(() => {
    store = new InMemorySnapshotStore();
    clock = new FakeClock();
    fetcher = new FakeFetcher(html);
    provider = new SnapshotProvider({
      fetcher,
      parser: new CheerioFrontPageParser(),
      store,
      clock,
      ttlMs: TTL_MS,
    });
  });

  it("fetches, parses and stores a fresh snapshot when none exists", async () => {
    const result = await provider.get({ refresh: false });

    expect(result.dataSource).toBe("fresh");
    expect(result.snapshot.entries).toHaveLength(12);
    expect(result.snapshot.fetchedAt).toEqual(clock.now());
    expect(store.saved).toHaveLength(1);
    expect(fetcher.calls).toBe(1);
  });

  it("reuses the stored snapshot within the TTL without fetching", async () => {
    await provider.get({ refresh: false });
    clock.advance(TTL_MS - 1);

    const result = await provider.get({ refresh: false });

    expect(result.dataSource).toBe("cache");
    expect(fetcher.calls).toBe(1);
  });

  it("fetches again once the snapshot is stale (age >= TTL)", async () => {
    await provider.get({ refresh: false });
    clock.advance(TTL_MS);

    const result = await provider.get({ refresh: false });

    expect(result.dataSource).toBe("fresh");
    expect(fetcher.calls).toBe(2);
    expect(store.saved).toHaveLength(2);
  });

  it("bypasses the cache when refresh is requested", async () => {
    await provider.get({ refresh: false });

    const result = await provider.get({ refresh: true });

    expect(result.dataSource).toBe("fresh");
    expect(fetcher.calls).toBe(2);
  });

  it("propagates fetch errors and stores nothing", async () => {
    fetcher.failWith(new SourceUnavailableError("down"));

    await expect(provider.get({ refresh: false })).rejects.toThrow(SourceUnavailableError);
    expect(store.saved).toHaveLength(0);
  });

  describe("single-flight", () => {
    let deferred: DeferredFetcher;

    beforeEach(() => {
      deferred = new DeferredFetcher();
      provider = new SnapshotProvider({
        fetcher: deferred,
        parser: new CheerioFrontPageParser(),
        store,
        clock,
        ttlMs: TTL_MS,
      });
    });

    it("shares one fetch between concurrent callers", async () => {
      const calls = Array.from({ length: 5 }, () => provider.get({ refresh: false }));
      deferred.resolveAll(html);
      const results = await Promise.all(calls);

      expect(deferred.calls).toBe(1);
      expect(store.saved).toHaveLength(1);
      expect(new Set(results.map((r) => r.snapshot)).size).toBe(1);
    });

    it("fetches again after the shared fetch settles", async () => {
      const failing = Promise.all([
        provider.get({ refresh: false }),
        provider.get({ refresh: false }),
      ]);
      deferred.rejectAll(new SourceUnavailableError("down"));
      await expect(failing).rejects.toThrow(SourceUnavailableError);
      expect(deferred.calls).toBe(1);

      const next = provider.get({ refresh: false });
      deferred.resolveAll(html);
      await expect(next).resolves.toMatchObject({ dataSource: "fresh" });
      expect(deferred.calls).toBe(2);
    });
  });
});

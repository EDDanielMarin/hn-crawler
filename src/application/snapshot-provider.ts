import type {
  Clock,
  FrontPageParser,
  PageFetcher,
  ProvidedSnapshot,
  Snapshot,
  SnapshotSource,
  SnapshotStore,
} from "./ports.js";

export interface SnapshotProviderDeps {
  readonly fetcher: PageFetcher;
  readonly parser: FrontPageParser;
  readonly store: SnapshotStore;
  readonly clock: Clock;
  readonly ttlMs: number;
}

/**
 * Returns the latest snapshot while it is fresh, otherwise downloads a new one.
 * Concurrent callers that need a download share a single in-flight request (single-flight), so a
 * burst of requests results in one request to the source.
 */
export class SnapshotProvider implements SnapshotSource {
  private inFlight: Promise<Snapshot> | null = null;

  constructor(private readonly deps: SnapshotProviderDeps) {}

  async get({ refresh }: { refresh: boolean }): Promise<ProvidedSnapshot> {
    if (!refresh) {
      const cached = this.freshCachedSnapshot();
      if (cached) return { snapshot: cached, dataSource: "cache" };
    }
    return { snapshot: await this.fetchShared(), dataSource: "fresh" };
  }

  private freshCachedSnapshot(): Snapshot | null {
    const latest = this.deps.store.latest();
    if (!latest) return null;
    const age = this.deps.clock.now().getTime() - latest.fetchedAt.getTime();
    return age < this.deps.ttlMs ? latest : null;
  }

  private fetchShared(): Promise<Snapshot> {
    this.inFlight ??= this.fetchAndStore().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async fetchAndStore(): Promise<Snapshot> {
    const html = await this.deps.fetcher.fetch();
    const snapshot: Snapshot = {
      fetchedAt: this.deps.clock.now(),
      entries: this.deps.parser.parse(html),
    };
    this.deps.store.save(snapshot);
    return snapshot;
  }
}

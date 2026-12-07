import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { GetEntries } from "../../../src/application/get-entries.js";
import { TrackedGetEntries } from "../../../src/application/tracked-get-entries.js";
import type { Clock, Logger, Snapshot, UsageRecorder } from "../../../src/application/ports.js";
import { SnapshotProvider } from "../../../src/application/snapshot-provider.js";
import { InvalidFilterError, SourceUnavailableError } from "../../../src/domain/errors.js";
import type { NewUsageRecord } from "../../../src/domain/usage.js";
import { CheerioFrontPageParser } from "../../../src/infrastructure/hn/cheerio-front-page-parser.js";
import { FakeFetcher } from "../../support/fakes.js";
import { EDGE_CASES, readFixture } from "../../support/fixtures.js";

/** Clock that moves 5 ms forward every time it is read. */
class SteppingClock implements Clock {
  private time = Date.parse("2026-12-06T12:00:00.000Z");
  now(): Date {
    const current = new Date(this.time);
    this.time += 5;
    return current;
  }
}

class InMemoryRecorder implements UsageRecorder {
  records: NewUsageRecord[] = [];
  failing = false;
  record(record: NewUsageRecord): void {
    if (this.failing) throw new Error("disk full");
    this.records.push(record);
  }
}

describe("TrackedGetEntries", () => {
  let fetcher: FakeFetcher;
  let recorder: InMemoryRecorder;
  let warn: Mock<Logger["warn"]>;
  let useCase: TrackedGetEntries;

  beforeEach(() => {
    fetcher = new FakeFetcher(readFixture(EDGE_CASES));
    recorder = new InMemoryRecorder();
    warn = vi.fn<Logger["warn"]>();
    const logger: Logger = { info: vi.fn(), warn, error: vi.fn() };
    const clock = new SteppingClock();
    let saved: Snapshot | null = null;
    const snapshots = new SnapshotProvider({
      fetcher,
      parser: new CheerioFrontPageParser(),
      store: {
        latest: () => saved,
        save: (snapshot) => {
          saved = snapshot;
        },
      },
      clock,
      ttlMs: 60_000,
    });
    useCase = new TrackedGetEntries(new GetEntries(snapshots), { usage: recorder, clock, logger });
  });

  it("records a successful request with all fields", async () => {
    const result = await useCase.execute({
      filter: "long-titles",
      refresh: true,
      interface: "api",
    });

    expect(recorder.records).toEqual([
      {
        requestedAt: "2026-12-06T12:00:00.000Z",
        filter: "long-titles",
        interface: "api",
        outcome: "success",
        errorCode: null,
        entriesReturned: result.count,
        durationMs: expect.any(Number) as number,
        dataSource: "fresh",
        forcedRefresh: true,
      },
    ]);
    expect(recorder.records[0]?.durationMs).toBeGreaterThan(0);
  });

  it("records cache hits", async () => {
    await useCase.execute({ interface: "cli" });
    await useCase.execute({ interface: "cli" });

    expect(recorder.records.map((r) => r.dataSource)).toEqual(["fresh", "cache"]);
    expect(recorder.records.map((r) => r.filter)).toEqual(["none", "none"]);
  });

  it("records rejected filters with the raw value and rethrows", async () => {
    await expect(useCase.execute({ filter: "foo", interface: "cli" })).rejects.toThrow(
      InvalidFilterError,
    );

    expect(recorder.records).toEqual([
      expect.objectContaining({
        filter: "foo",
        outcome: "error",
        errorCode: "INVALID_FILTER",
        entriesReturned: null,
        dataSource: null,
      }),
    ]);
    expect(fetcher.calls).toBe(0);
  });

  it("records source failures", async () => {
    fetcher.failWith(new SourceUnavailableError("down"));

    await expect(useCase.execute({ interface: "api" })).rejects.toThrow(SourceUnavailableError);

    expect(recorder.records).toEqual([
      expect.objectContaining({ outcome: "error", errorCode: "SOURCE_UNAVAILABLE" }),
    ]);
  });

  it("still returns the result when recording fails, and logs a warning", async () => {
    recorder.failing = true;

    const result = await useCase.execute({ interface: "cli" });

    expect(result.count).toBe(12);
    expect(warn).toHaveBeenCalledOnce();
  });
});

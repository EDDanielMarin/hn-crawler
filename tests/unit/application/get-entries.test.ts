import { describe, expect, it, vi } from "vitest";
import { GetEntries } from "../../../src/application/get-entries.js";
import type { SnapshotSource } from "../../../src/application/ports.js";
import { createEntry } from "../../../src/domain/entry.js";
import { InvalidFilterError } from "../../../src/domain/errors.js";

const entries = [
  createEntry({ rank: 1, title: "A short one", points: 5, comments: 50 }),
  createEntry({ rank: 2, title: "This title has more than five words", points: 90, comments: 3 }),
  createEntry({ rank: 3, title: "Tiny", points: 40, comments: 1 }),
];

/** The use case depends only on the SnapshotSource port, so a stub is enough. */
const sourceReturning = (dataSource: "fresh" | "cache") => {
  const get = vi.fn<SnapshotSource["get"]>().mockResolvedValue({
    snapshot: { fetchedAt: new Date("2026-12-06T12:00:00.000Z"), entries },
    dataSource,
  });
  return { get };
};

describe("GetEntries", () => {
  it("returns every entry in rank order when no filter is given", async () => {
    const result = await new GetEntries(sourceReturning("cache")).execute({});

    expect(result).toMatchObject({
      filter: "none",
      fetchedAt: "2026-12-06T12:00:00.000Z",
      dataSource: "cache",
      count: 3,
    });
    expect(result.entries.map((e) => e.rank)).toEqual([1, 2, 3]);
  });

  it("applies the requested filter and reports its count", async () => {
    const result = await new GetEntries(sourceReturning("fresh")).execute({
      filter: "short-titles",
    });

    expect(result.filter).toBe("short-titles");
    expect(result.entries.map((e) => e.rank)).toEqual([3, 1]);
    expect(result.count).toBe(2);
  });

  it("passes the refresh flag to the snapshot source", async () => {
    const source = sourceReturning("fresh");

    await new GetEntries(source).execute({ refresh: true });

    expect(source.get).toHaveBeenCalledWith({ refresh: true });
  });

  it("rejects an unknown filter before asking for a snapshot", async () => {
    const source = sourceReturning("cache");

    await expect(new GetEntries(source).execute({ filter: "foo" })).rejects.toThrow(
      InvalidFilterError,
    );
    expect(source.get).not.toHaveBeenCalled();
  });
});

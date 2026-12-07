import { describe, expect, it } from "vitest";
import { createEntry } from "../../../src/domain/entry.js";

describe("createEntry", () => {
  it("builds an immutable entry and derives the word count", () => {
    const entry = createEntry({
      rank: 3,
      title: "  This is - a self-explained example ",
      points: 10,
      comments: 2,
    });

    expect(entry).toEqual({
      rank: 3,
      title: "This is - a self-explained example",
      points: 10,
      comments: 2,
      wordCount: 5,
    });
    expect(Object.isFrozen(entry)).toBe(true);
  });

  it.each([
    [{ rank: 0, title: "t", points: 0, comments: 0 }, /rank/],
    [{ rank: 31, title: "t", points: 0, comments: 0 }, /rank/],
    [{ rank: 1.5, title: "t", points: 0, comments: 0 }, /rank/],
    [{ rank: 1, title: "   ", points: 0, comments: 0 }, /title/],
    [{ rank: 1, title: "t", points: -1, comments: 0 }, /points/],
    [{ rank: 1, title: "t", points: 0, comments: -3 }, /comments/],
    [{ rank: 1, title: "t", points: Number.NaN, comments: 0 }, /points/],
  ])("rejects invalid raw data %j", (raw, message) => {
    expect(() => createEntry(raw)).toThrow(message);
  });
});

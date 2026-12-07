import { describe, expect, it } from "vitest";
import { createEntry, type Entry } from "../../../src/domain/entry.js";
import { InvalidFilterError } from "../../../src/domain/errors.js";
import { applyFilter, listFilters, resolveFilter } from "../../../src/domain/filters.js";
import { CheerioFrontPageParser } from "../../../src/infrastructure/hn/cheerio-front-page-parser.js";
import { readFixture, REAL_FRONT_PAGE } from "../../support/fixtures.js";

const entry = (rank: number, title: string, points: number, comments: number): Entry =>
  createEntry({ rank, title, points, comments });

/** Synthetic set covering boundaries and ties. Word counts in comments. */
const ENTRIES: readonly Entry[] = [
  entry(1, "This is - a self-explained example", 50, 10), // 5 words
  entry(2, "One two three four five six", 10, 40), // 6
  entry(3, "Short title", 99, 0), // 2
  entry(4, "Another long title with many words here", 5, 40), // 7 (ties rank 2 on comments)
  entry(5, "Ask HN: what are you working on?", 70, 300), // 7
  entry(6, "Exactly five words in title", 99, 1), // 5 (ties rank 3 on points)
  entry(7, "— Rust 2.0 —", 300, 25), // 2
];

const ids = (entries: readonly Entry[]): number[] => entries.map((e) => e.rank);
const real = new CheerioFrontPageParser().parse(readFixture(REAL_FRONT_PAGE));

describe("filter registry", () => {
  it("resolves known ids and lists them all", () => {
    expect(resolveFilter("long-titles").id).toBe("long-titles");
    expect(listFilters().map((f) => f.id)).toEqual(expect.arrayContaining(["none", "long-titles"]));
  });

  it("rejects unknown ids listing the valid ones", () => {
    const error = (() => {
      try {
        resolveFilter("foo");
      } catch (e) {
        return e;
      }
      return null;
    })();

    expect(error).toBeInstanceOf(InvalidFilterError);
    expect((error as InvalidFilterError).requested).toBe("foo");
    expect((error as InvalidFilterError).validFilters).toEqual(listFilters().map((f) => f.id));
  });
});

describe("none filter", () => {
  it("returns every entry in rank order", () => {
    const shuffled = [...ENTRIES].reverse();
    expect(ids(applyFilter(shuffled, resolveFilter("none")))).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("long-titles filter", () => {
  const longTitles = resolveFilter("long-titles");

  it("keeps only titles with more than five words", () => {
    const result = applyFilter(ENTRIES, longTitles);
    expect(result.every((e) => e.wordCount > 5)).toBe(true);
    expect(ids(result).sort()).toEqual([2, 4, 5]);
  });

  it("orders by comments descending, ties by rank ascending", () => {
    expect(ids(applyFilter(ENTRIES, longTitles))).toEqual([5, 2, 4]);
  });

  it('excludes the brief\'s 5-word example "This is - a self-explained example"', () => {
    expect(ids(applyFilter(ENTRIES, longTitles))).not.toContain(1);
  });

  it("orders the real front page by comments (non-increasing)", () => {
    const comments = applyFilter(real, longTitles).map((e) => e.comments);
    expect(comments).toEqual(comments.toSorted((a, b) => b - a));
  });

  it("does not mutate its input", () => {
    const input = [...ENTRIES];
    applyFilter(input, longTitles);
    expect(input).toEqual(ENTRIES);
  });
});

describe("short-titles filter", () => {
  const shortTitles = resolveFilter("short-titles");

  it("keeps only titles with five or fewer words", () => {
    const result = applyFilter(ENTRIES, shortTitles);
    expect(result.every((e) => e.wordCount <= 5)).toBe(true);
    expect(ids(result).sort()).toEqual([1, 3, 6, 7]);
  });

  it("orders by points descending, ties by rank ascending", () => {
    expect(ids(applyFilter(ENTRIES, shortTitles))).toEqual([7, 3, 6, 1]);
  });

  it('includes the brief\'s 5-word example "This is - a self-explained example"', () => {
    expect(ids(applyFilter(ENTRIES, shortTitles))).toContain(1);
  });

  it("orders the real front page by points (non-increasing)", () => {
    const points = applyFilter(real, shortTitles).map((e) => e.points);
    expect(points).toEqual(points.toSorted((a, b) => b - a));
  });
});

describe("long-titles and short-titles partition the entries", () => {
  it.each([
    ["synthetic set", ENTRIES],
    ["real front page", real],
  ])("covers every entry exactly once (%s)", (_, entries) => {
    const long = ids(applyFilter(entries, resolveFilter("long-titles")));
    const short = ids(applyFilter(entries, resolveFilter("short-titles")));

    expect(long.filter((rank) => short.includes(rank))).toEqual([]);
    expect([...long, ...short].sort((a, b) => a - b)).toEqual(ids(entries).sort((a, b) => a - b));
  });
});

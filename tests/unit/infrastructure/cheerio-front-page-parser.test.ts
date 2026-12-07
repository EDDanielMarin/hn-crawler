import { describe, expect, it } from "vitest";
import { SourceUnparsableError } from "../../../src/domain/errors.js";
import { CheerioFrontPageParser } from "../../../src/infrastructure/hn/cheerio-front-page-parser.js";
import { EDGE_CASES, readFixture, REAL_FRONT_PAGE } from "../../support/fixtures.js";

const parser = new CheerioFrontPageParser();

describe("CheerioFrontPageParser", () => {
  describe("real front page (2026-12-06)", () => {
    const entries = parser.parse(readFixture(REAL_FRONT_PAGE));

    it("extracts exactly 30 entries ranked 1 to 30", () => {
      expect(entries).toHaveLength(30);
      expect(entries.map((e) => e.rank)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    });

    it("extracts number, title, points and comments as shown on the page", () => {
      expect(entries.slice(0, 5)).toEqual([
        {
          rank: 1,
          title: "Making open-source models reliable research assistants for mathematicians",
          points: 775,
          comments: 289,
          wordCount: 8,
        },
        {
          rank: 2,
          title: "Open source firmware for MediaTek MT7601U USB WiFi cards",
          points: 90,
          comments: 20,
          wordCount: 9,
        },
        {
          rank: 3,
          title: "Cracking the cryptogram in a Zürich law firm's window",
          points: 423,
          comments: 69,
          wordCount: 9,
        },
        {
          rank: 4,
          title: "Show HN: German Enigma Machine Walkthrough",
          points: 71,
          comments: 7,
          wordCount: 6,
        },
        {
          rank: 5,
          title: "I randomly started caring about coconut water",
          points: 311,
          comments: 203,
          wordCount: 7,
        },
      ]);
    });

    it("keeps job posts with zero points and comments", () => {
      expect(entries[22]).toMatchObject({ rank: 23, points: 0, comments: 0 });
    });

    it("never includes the domain (sitebit) in the title", () => {
      expect(entries.every((e) => !/\(\S+\.\S+\)$/.test(e.title))).toBe(true);
    });
  });

  describe("edge cases fixture", () => {
    const entries = parser.parse(readFixture(EDGE_CASES));
    const byRank = (rank: number) => entries.find((e) => e.rank === rank);

    it("returns all available entries when there are fewer than 30", () => {
      expect(entries).toHaveLength(12);
    });

    it("reports missing points and comments as 0 (job post)", () => {
      expect(byRank(4)).toMatchObject({ points: 0, comments: 0 });
    });

    it('reports "discuss" as 0 comments', () => {
      expect(byRank(5)).toMatchObject({ points: 7, comments: 0 });
    });

    it("parses thousands separators and singular forms", () => {
      expect(byRank(3)?.comments).toBe(1234);
      expect(byRank(6)?.comments).toBe(1);
      expect(byRank(7)?.points).toBe(1500);
    });

    it("decodes entities and counts words in titles", () => {
      expect(byRank(1)).toMatchObject({
        title: "This is - a self-explained example",
        wordCount: 5,
      });
      expect(byRank(6)).toMatchObject({ title: "a — b | c & d", wordCount: 4 });
      expect(byRank(9)?.wordCount).toBe(6);
    });
  });

  it.each([
    ["an empty document", "<html></html>"],
    [
      "a page without entry rows",
      "<html><body><table><tr><td>Nope</td></tr></table></body></html>",
    ],
  ])("throws SourceUnparsableError for %s", (_, html) => {
    expect(() => parser.parse(html)).toThrow(SourceUnparsableError);
  });

  it("throws SourceUnparsableError when a row has no title", () => {
    const html = `<table><tr class="athing"><td><span class="rank">1.</span></td></tr></table>`;
    expect(() => parser.parse(html)).toThrow(SourceUnparsableError);
  });
});

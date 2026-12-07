import { countWords } from "./word-count.js";

/** Maximum number of front-page entries handled by the crawler. */
export const MAX_ENTRIES = 30;

/** One item of the Hacker News front page. */
export interface Entry {
  /** Rank as displayed on the page (1–30). */
  readonly rank: number;
  readonly title: string;
  readonly points: number;
  readonly comments: number;
  /** Derived from the title with {@link countWords}. */
  readonly wordCount: number;
}

export interface RawEntry {
  readonly rank: number;
  readonly title: string;
  readonly points: number;
  readonly comments: number;
}

const isNonNegativeInteger = (value: number): boolean => Number.isInteger(value) && value >= 0;

/**
 * Validates raw scraped values and builds an immutable {@link Entry}.
 * Throws a plain `Error` on invalid input: callers at the parsing boundary translate it.
 */
export function createEntry(raw: RawEntry): Entry {
  const title = raw.title.trim();

  if (!Number.isInteger(raw.rank) || raw.rank < 1 || raw.rank > MAX_ENTRIES) {
    throw new Error(`Invalid rank ${raw.rank}: expected an integer between 1 and ${MAX_ENTRIES}`);
  }
  if (title.length === 0) {
    throw new Error(`Invalid title for rank ${raw.rank}: title is empty`);
  }
  if (!isNonNegativeInteger(raw.points)) {
    throw new Error(`Invalid points for rank ${raw.rank}: ${raw.points}`);
  }
  if (!isNonNegativeInteger(raw.comments)) {
    throw new Error(`Invalid comments for rank ${raw.rank}: ${raw.comments}`);
  }

  return Object.freeze({
    rank: raw.rank,
    title,
    points: raw.points,
    comments: raw.comments,
    wordCount: countWords(title),
  });
}

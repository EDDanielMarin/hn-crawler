import type { Entry } from "./entry.js";
import { InvalidFilterError } from "./errors.js";

/** Titles with more than this many words are "long"; the rest are "short". */
export const TITLE_WORD_THRESHOLD = 5;

export type SortField = "rank" | "points" | "comments";
export type SortDirection = "asc" | "desc";

/**
 * A filter is data, not code paths: a selection predicate plus an ordering. Adding a filter means
 * adding one entry to the registry below; `applyFilter` handles every filter the same way.
 */
export interface FilterDefinition {
  readonly id: string;
  readonly description: string;
  readonly predicate: (entry: Entry) => boolean;
  readonly orderBy: { readonly field: SortField; readonly direction: SortDirection };
}

const FILTERS = [
  {
    id: "none",
    description: "All entries in front-page order",
    predicate: () => true,
    orderBy: { field: "rank", direction: "asc" },
  },
  {
    id: "long-titles",
    description: `Titles with more than ${TITLE_WORD_THRESHOLD} words, most comments first`,
    predicate: (entry) => entry.wordCount > TITLE_WORD_THRESHOLD,
    orderBy: { field: "comments", direction: "desc" },
  },
  {
    id: "short-titles",
    description: `Titles with ${TITLE_WORD_THRESHOLD} or fewer words, most points first`,
    predicate: (entry) => entry.wordCount <= TITLE_WORD_THRESHOLD,
    orderBy: { field: "points", direction: "desc" },
  },
] as const satisfies readonly FilterDefinition[];

export type FilterId = (typeof FILTERS)[number]["id"];

export function listFilters(): readonly FilterDefinition[] {
  return FILTERS;
}

/** Finds a filter by id; throws {@link InvalidFilterError} listing the valid ids otherwise. */
export function resolveFilter(id: string): FilterDefinition {
  const filter = FILTERS.find((candidate) => candidate.id === id);
  if (!filter) {
    throw new InvalidFilterError(
      id,
      FILTERS.map((f) => f.id),
    );
  }
  return filter;
}

/**
 * Selects and orders entries (O(n log n)). Ties on the sort field keep front-page rank order so
 * results are deterministic. The input array is not modified.
 */
export function applyFilter(entries: readonly Entry[], filter: FilterDefinition): Entry[] {
  const { field, direction } = filter.orderBy;
  const sign = direction === "asc" ? 1 : -1;
  return entries
    .filter(filter.predicate)
    .toSorted((a, b) => sign * (a[field] - b[field]) || a.rank - b.rank);
}

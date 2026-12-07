import { listFilters } from "../domain/filters.js";

/** Public view of a filter (`FilterInfo` in the HTTP contract), shared by CLI and API. */
export interface FilterInfo {
  readonly id: string;
  readonly description: string;
}

export function filterInfos(): FilterInfo[] {
  return listFilters().map(({ id, description }) => ({ id, description }));
}

import type { EntriesResult } from "../../application/get-entries.js";
import type { FilterInfo } from "../filter-info.js";

const TITLE_WIDTH = 60;

export interface Column<Row> {
  readonly header: string;
  readonly align: "left" | "right";
  readonly value: (row: Row) => string;
  readonly maxWidth?: number;
}

function truncate(text: string, max: number | undefined): string {
  if (max === undefined || text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

/** Renders rows as an aligned plain-text table (generic, reused by every CLI listing). */
export function renderTable<Row>(rows: readonly Row[], columns: readonly Column<Row>[]): string {
  const cells = rows.map((row) => columns.map((c) => truncate(c.value(row), c.maxWidth)));
  const widths = columns.map((c, i) =>
    Math.max(c.header.length, ...cells.map((line) => line[i]?.length ?? 0)),
  );
  const pad = (text: string, i: number): string => {
    const width = widths[i] ?? 0;
    return columns[i]?.align === "right" ? text.padStart(width) : text.padEnd(width);
  };
  const line = (values: readonly string[]): string =>
    values
      .map((value, i) => pad(value, i))
      .join("  ")
      .trimEnd();

  return [line(columns.map((c) => c.header)), ...cells.map(line)].join("\n") + "\n";
}

const ENTRY_COLUMNS: readonly Column<EntriesResult["entries"][number]>[] = [
  { header: "#", align: "right", value: (e) => String(e.rank) },
  { header: "Title", align: "left", value: (e) => e.title, maxWidth: TITLE_WIDTH },
  { header: "Points", align: "right", value: (e) => String(e.points) },
  { header: "Comments", align: "right", value: (e) => String(e.comments) },
  { header: "Words", align: "right", value: (e) => String(e.wordCount) },
];

export function renderEntriesTable(result: EntriesResult): string {
  const summary =
    `filter: ${result.filter} · ${result.count} entries · ` +
    `source: ${result.dataSource} (fetched ${result.fetchedAt})`;
  return `${summary}\n\n${renderTable(result.entries, ENTRY_COLUMNS)}`;
}

export function renderJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

const FILTER_COLUMNS: readonly Column<FilterInfo>[] = [
  { header: "Id", align: "left", value: (f) => f.id },
  { header: "Description", align: "left", value: (f) => f.description },
];

export function renderFiltersTable(filters: readonly FilterInfo[]): string {
  return renderTable(filters, FILTER_COLUMNS);
}

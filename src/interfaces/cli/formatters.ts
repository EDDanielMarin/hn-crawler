import type { EntriesResult } from "../../application/get-entries.js";
import type { FilterInfo } from "../filter-info.js";
import type { UsageRecord, UsageSummary } from "../../domain/usage.js";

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

const USAGE_COLUMNS: readonly Column<UsageRecord>[] = [
  { header: "Id", align: "right", value: (r) => String(r.id) },
  { header: "Requested at", align: "left", value: (r) => r.requestedAt },
  { header: "Interface", align: "left", value: (r) => r.interface },
  { header: "Filter", align: "left", value: (r) => r.filter, maxWidth: 20 },
  { header: "Outcome", align: "left", value: (r) => r.outcome },
  { header: "Error", align: "left", value: (r) => r.errorCode ?? "-" },
  { header: "Entries", align: "right", value: (r) => String(r.entriesReturned ?? "-") },
  { header: "Source", align: "left", value: (r) => r.dataSource ?? "-" },
  { header: "Refresh", align: "left", value: (r) => (r.forcedRefresh ? "yes" : "no") },
  { header: "ms", align: "right", value: (r) => r.durationMs.toFixed(1) },
];

export function renderUsageTable(records: readonly UsageRecord[]): string {
  return records.length === 0 ? "No usage recorded yet.\n" : renderTable(records, USAGE_COLUMNS);
}

const COUNT_COLUMNS: readonly Column<[string, number]>[] = [
  { header: "Value", align: "left", value: ([key]) => key },
  { header: "Requests", align: "right", value: ([, count]) => String(count) },
];

export function renderUsageSummary(summary: UsageSummary): string {
  const section = (title: string, counts: Readonly<Record<string, number>>): string =>
    `\n${title}\n${renderTable(Object.entries(counts), COUNT_COLUMNS)}`;

  return [
    `Total requests: ${summary.total}\n`,
    `Cache hit rate: ${(summary.cacheHitRate * 100).toFixed(1)}%\n`,
    `Average duration: ${summary.avgDurationMs.toFixed(1)} ms\n`,
    section("By filter", summary.byFilter),
    section("By interface", summary.byInterface),
    section("By outcome", summary.byOutcome),
  ].join("");
}

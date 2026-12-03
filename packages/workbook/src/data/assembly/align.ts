import { WorkbookError } from "../../model/error";
import { workbookColumns, workbookTransactionCellLimit } from "../../model/range";
import { workbookResultKeys } from "../keys";
import { missingTableDatum } from "./read";
import type { WorkbookMergeTablesOptions, WorkbookTableDatum, WorkbookTableInputRows, WorkbookTableReader } from "./types";

/** @param source - Current source with title rows. @param titleAlignment - Match by the last title row. @returns Column keys in source order. */
function tableColumnKeys(source: WorkbookTableInputRows, titleAlignment: boolean): readonly (string | number)[] {
  const width = source.range.endColumn - source.range.startColumn + 1;
  if (!titleAlignment) return Array.from({ length: width }, (_, index) => index);
  const header = source.headers.at(-1);
  if (!header) throw new WorkbookError("invalid-input", "Provide at least one title row to align columns by name.");
  const keys = header.map(({ value }) => value.status === "value" && typeof value.value === "string" ? value.value.trim().toUpperCase() : "");
  if (keys.includes("") || new Set(keys).size !== keys.length) {
    throw new WorkbookError("invalid-input", "Use nonempty, distinct text titles in each source's last title row.");
  }
  return keys;
}

/**
 * @param sources - Rectangular source tables in the requested order.
 * @param options - Alignment, title, deduplication and source-label settings.
 * @param reader - Source names retained in the output.
 * @returns Merged layout and exact omitted-row count.
 */
export function alignWorkbookTables(sources: readonly WorkbookTableInputRows[], options: WorkbookMergeTablesOptions, reader: WorkbookTableReader) {
  const sourceColumn = options.sourceColumn?.trim();
  if (options.sourceColumn !== undefined && !sourceColumn) throw new WorkbookError("invalid-input", "Choose a nonempty title for the source column.");
  const columns = new Map<string | number, number>();
  const titles: WorkbookTableDatum[][] = Array.from({ length: options.headers ?? 1 }, () => []);
  const mappings = sources.map(source => tableColumnKeys(source, options.align === "title").map((key, column) => {
    const existing = columns.get(key);
    if (existing !== undefined) return existing;
    const destination = columns.size;
    columns.set(key, destination);
    for (const [index, row] of source.headers.entries()) titles[index]!.push(row[column]!);
    return destination;
  }));
  const width = columns.size + Number(sourceColumn !== undefined);
  if (width > workbookColumns) throw new WorkbookError("resource-limit", "The combined table exceeds the worksheet column limit.");
  if (sourceColumn && options.align === "title" && columns.has(sourceColumn.toUpperCase())) {
    throw new WorkbookError("invalid-input", "Choose a source column title that differs from the data titles.");
  }
  if (sourceColumn && titles.length) {
    for (const row of titles.slice(0, -1)) row.push(missingTableDatum);
    titles.at(-1)!.push({ value: { status: "value", value: sourceColumn } });
  }

  // Intern only source values. A missing aligned column participates as blank, and provenance never changes equality.
  const identify = workbookResultKeys(false);
  const seen = new Set<string>();
  const data: WorkbookTableDatum[][] = [];
  let skipped = 0;
  for (const [index, source] of sources.entries()) {
    skipped += source.skipped;
    const mapping = mappings[index]!;
    const label: WorkbookTableDatum = { value: { status: "value", value: reader.sheetName(source.range.sheetId) } };
    for (const row of source.data) {
      if (options.deduplicate) {
        const ordered = row.flatMap(({ value }, column) => value.status === "value" && value.value === null
          ? [] : [{ column: mapping[column]!, key: identify(value) }]).sort((a, b) => a.column - b.column);
        const key = ordered.map(({ column, key }) => `${column}:${key}`).join(",");
        if (seen.has(key)) { skipped++; continue; }
        seen.add(key);
      }
      if ((data.length + titles.length + 1) * width > workbookTransactionCellLimit) {
        throw new WorkbookError("resource-limit", `The combined table may contain at most ${workbookTransactionCellLimit} cells.`);
      }
      const aligned = Array.from({ length: columns.size }, () => missingTableDatum);
      for (const [column, destination] of mapping.entries()) aligned[destination] = row[column]!;
      if (sourceColumn) aligned.push(label);
      data.push(aligned);
    }
  }
  return { width, titles, data, skipped };
}

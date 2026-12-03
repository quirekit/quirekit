import { WorkbookError } from "../../model/error";
import { parseWorkbookColumn } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookRowOrder } from "../../structure/types";
import { workbookResultKeys } from "../keys";
import type { WorkbookCleanupPlan, WorkbookCleanupReader, WorkbookDeduplicationOptions, WorkbookDeduplicationPreview } from "./types";

/** @param source - Complete rectangle to compact. @param options - Key columns and visibility policy.
 * @param reader - Committed or overlaid workbook values. @returns Scan, relative row movement, and inputs to clear in the tail. */
export function planWorkbookDeduplication(
  source: WorkbookRange, options: WorkbookDeduplicationOptions, reader: WorkbookCleanupReader
): WorkbookCleanupPlan {
  const { sheetId, startColumn, endColumn, endRow } = source;
  const startRow = source.startRow + (options.header ? 1 : 0);
  const columns = options.columns.map(parseWorkbookColumn);
  if (!columns.length || new Set(columns).size !== columns.length || columns.some(column => column < startColumn || column > endColumn)) {
    throw new WorkbookError("invalid-input", "Choose distinct comparison columns in the selected range.");
  }
  const identify = workbookResultKeys(options.caseSensitive === true);
  const rows: Array<{ row: number; key: string }> = [];
  const retained = new Map<string, number>();
  let skippedRows = 0;

  // Intern each typed value before constructing a composite key. This avoids copying full text into every row key.
  for (let row = startRow; row <= endRow; row++) {
    if (!options.includeHidden && reader.hidden(row)) { skippedRows++; continue; }
    const results = columns.map(column => reader.result({ sheetId, row, column }));
    if (results.every(result => result.status === "value" && result.value === null)) {
      let occupied = false;
      for (let column = startColumn; !occupied && column <= endColumn; column++) occupied = reader.input({ sheetId, row, column }) !== null;
      if (!occupied) { skippedRows++; continue; }
    }
    const key = results.map(identify).join(",");
    rows.push({ row, key });
    if (options.keep === "last" || !retained.has(key)) retained.set(key, row);
  }
  const kept: number[] = [], removed: number[] = [];
  const sample: WorkbookDeduplicationPreview["sample"][number][] = [];
  for (const { row, key } of rows) {
    const retainedRow = retained.get(key)!;
    if (retainedRow === row) { kept.push(row); continue; }
    removed.push(row);
    if (sample.length < 12) sample.push({ row, retainedRow });
  }
  const preview: WorkbookDeduplicationPreview = {
    kind: "deduplicateRows", source, output: { ...source, startRow: Math.min(startRow, endRow) },
    removedRows: removed.length, retainedRows: kept.length, skippedRows, sample
  };
  if (!removed.length) return { preview, writes: [] };
  if (reader.intersectsMerge(preview.output)) throw new WorkbookError("command-unavailable", "Split merged cells before removing duplicate rows.");

  // A complete permutation moves source styles with their cells. Its discarded inputs can then be cleared together.
  const destinations = Array.from({ length: endRow - startRow + 1 }, (_, index) => startRow + index);
  [...kept, ...removed].forEach((row, index) => { destinations[row - startRow] = rows[index]!.row; });
  const order: WorkbookRowOrder | undefined = destinations.some((row, index) => row !== startRow + index)
    ? Object.freeze({ ...preview.output, purpose: "deduplicate", destinations: Object.freeze(destinations) }) : undefined;
  const clearRows = rows.slice(kept.length).map(({ row }) => row);
  return { preview, writes: [], clearRows, order };
}

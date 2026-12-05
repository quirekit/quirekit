import { WorkbookError } from "../../model/error";
import { parseWorkbookColumn } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookRowOrder } from "../../structure/types";
import { workbookResultKeys } from "../keys";
import type { WorkbookCleanupPlan, WorkbookCleanupReader, WorkbookCleanupWrite, WorkbookDeduplicationOptions,
  WorkbookDeduplicationPreview, WorkbookDuplicateHighlightSample, WorkbookRowComparisonOptions } from "./types";

const duplicateRowFills = ["#dbeafe", "#fce6d5", "#def3e4", "#ece1fa", "#f9dfe7", "#f6edcd", "#dbf0ee", "#eee8e0"] as const;

/** @param source - Full selected rectangle. @param options - Comparison keys and visibility.
 * @param reader - Committed or overlaid workbook data. @returns Participating rows with interned composite identities. */
function comparableRows(source: WorkbookRange, options: WorkbookRowComparisonOptions, reader: WorkbookCleanupReader) {
  const { sheetId, startColumn, endColumn, endRow } = source;
  const startRow = source.startRow + (options.header ? 1 : 0);
  const columns = options.columns.map(parseWorkbookColumn);
  if (!columns.length || new Set(columns).size !== columns.length || columns.some(column => column < startColumn || column > endColumn)) {
    throw new WorkbookError("invalid-input", "Choose distinct comparison columns in the selected range.");
  }
  const identify = workbookResultKeys(options.caseSensitive === true);
  const rows: Array<{ row: number; key: string }> = [];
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
    rows.push({ row, key: results.map(identify).join(",") });
  }
  return { rows, skippedRows, output: { ...source, startRow: Math.min(startRow, endRow) } };
}

/** @param source - Complete rectangle to compact. @param options - Key columns and visibility policy.
 * @param reader - Committed or overlaid workbook values. @returns Scan, row movement, and inputs to clear in the tail. */
export function planWorkbookDeduplication(
  source: WorkbookRange, options: WorkbookDeduplicationOptions, reader: WorkbookCleanupReader
): WorkbookCleanupPlan {
  const { rows, skippedRows, output } = comparableRows(source, options, reader);
  const { startRow, endRow } = output;
  const retained = new Map<string, number>();
  for (const { row, key } of rows) {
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
    kind: "deduplicateRows", source, output,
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

/** @param source - Selected records and extent of their row fills. @param options - Matching rules.
 * @param reader - Values and appearance at the same revision. @returns Static background edits and a bounded grouping preview. */
export function planWorkbookDuplicateHighlight(source: WorkbookRange, options: WorkbookRowComparisonOptions,
  reader: WorkbookCleanupReader): WorkbookCleanupPlan {
  const { rows, skippedRows, output } = comparableRows(source, { ...options, caseSensitive: options.caseSensitive !== false }, reader);
  const counts = new Map<string, number>();
  for (const { key } of rows) counts.set(key, (counts.get(key) ?? 0) + 1);
  const groups = new Map<string, number>();
  const sample: WorkbookDuplicateHighlightSample[] = [], writes: WorkbookCleanupWrite[] = [];
  let matchedRows = 0;
  // Keep group numbering stable in source order and scope each fill to the reviewed record.
  for (const { row, key } of rows) {
    if (counts.get(key) === 1) continue;
    if (reader.intersectsMerge({ ...output, startRow: row, endRow: row })) {
      throw new WorkbookError("command-unavailable", "请先取消重复行中的合并单元格，再高亮重复行。");
    }
    const group = groups.get(key) ?? groups.size + 1;
    groups.set(key, group);
    const background = duplicateRowFills[(group - 1) % duplicateRowFills.length]!;
    matchedRows++;
    if (sample.length < 12) sample.push({ row, group, background });
    const format = { background };
    for (let column = output.startColumn; column <= output.endColumn; column++) {
      const address = { sheetId: output.sheetId, row, column };
      if (reader.background?.(address)?.toLowerCase() === background) continue;
      writes.push({ address, input: reader.input(address), format });
    }
  }
  return { writes, preview: { kind: "highlightDuplicateRows", source, output, groupCount: groups.size, matchedRows,
    changedCells: writes.length, skippedRows, sample } };
}

import { WorkbookError } from "../../../model/error";
import { formatWorkbookColumn, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookCleanupReader, WorkbookTextSplitMode } from "../types";
import { readWorkbookExtractedRows } from "./extraction";
import { splitWorkbookFields } from "./fields";
import { inferWorkbookSplit } from "./inference";
import type { WorkbookSplitRows } from "./types";

/** @param row - Source row. @param column - Source column. @param cause - Field parsing failure.
 * @returns A diagnostic pointing to the source input. */
export function workbookSplitSourceError(row: number, column: number, cause: unknown): WorkbookError {
  const details = cause instanceof Error ? cause.message : "Check the source cell.";
  return new WorkbookError(cause instanceof WorkbookError ? cause.code : "invalid-input",
    "Source row " + (row + 1) + ", column " + formatWorkbookColumn(column) + ". " + details, { cause });
}

/** @param range - One column. @param reader - Workbook data at the reviewed revision.
 * @returns Authored text together with its original row. */
function* literalSplitRows({ sheetId, startColumn, startRow, endRow }: WorkbookRange, reader: WorkbookCleanupReader) {
  for (let row = startRow; row <= endRow; row++) {
    const input = reader.input({ sheetId, row, column: startColumn });
    if (input?.kind === "value" && typeof input.value === "string") yield { row, value: input.value };
  }
}

/** @param source - One source column. @param mode - Chosen extraction rule. @param reader - Current literal inputs.
 * @returns Aligned fields to map to the output columns. */
export function readWorkbookSplitRows(source: WorkbookRange, mode: WorkbookTextSplitMode, reader: WorkbookCleanupReader): WorkbookSplitRows {
  if (mode.type === "extract") return readWorkbookExtractedRows(source, mode, reader);
  const { split, delimiters } = mode.type === "auto"
    ? inferWorkbookSplit(literalSplitRows(source, reader)) : { split: splitWorkbookFields(mode), delimiters: undefined };
  const rows: WorkbookSplitRows["rows"][number][] = [];
  let fieldCount = 0;
  let fieldCells = 0;
  for (const { row, value } of literalSplitRows(source, reader)) {
    let fields;
    try { fields = split(value); }
    catch (error) { throw workbookSplitSourceError(row, source.startColumn, error); }
    if (!fields.length) continue;
    fieldCount = Math.max(fieldCount, fields.length);
    fieldCells += fields.length;
    if (fieldCells > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "The split exceeds the selected transaction's cell limit.");
    rows.push({ row, fields });
  }
  return { rows, fieldCount, ...(delimiters && { detectedDelimiters: delimiters }) };
}

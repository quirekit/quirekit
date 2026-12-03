import { WorkbookError } from "../model/error";
import { checkWorkbookQueryColumn, matchingWorkbookRows, queryWorkbookValue } from "./filter";
import { maxWorkbookPageCells, workbookPage } from "./read";
import type { WorkbookAggregate, WorkbookAggregateRequest, WorkbookQueryReader, WorkbookSlice, WorkbookSliceRequest, WorkbookSliceRow } from "./types";

/**
 * @param reader - Current committed state.
 * @param request - Source and requested projection.
 * @returns Page of matching rows and complete match count.
 */
export function sliceWorkbookRows(reader: WorkbookQueryReader, request: WorkbookSliceRequest): WorkbookSlice {
  const { range, columns, where = [] } = request;
  if (columns.length < 1 || columns.length > maxWorkbookPageCells || new Set(columns).size !== columns.length) {
    throw new WorkbookError("invalid-input", "Select distinct columns that fit within one page.");
  }
  for (const column of columns) checkWorkbookQueryColumn(range, column);
  const { offset, limit } = workbookPage(request, maxWorkbookPageCells);
  const size = Math.min(limit, Math.floor(maxWorkbookPageCells / columns.length));
  const rows: WorkbookSliceRow[] = [];
  let matchedRows = 0;
  for (const row of matchingWorkbookRows(reader, range, where)) {
    if (matchedRows >= offset && rows.length < size) rows.push({ row, cells: columns.map(column => reader.cell(range.sheetId, row, column)) });
    matchedRows++;
  }
  const following = offset + rows.length;
  return {
    revision: reader.revision, range: { ...range }, scannedRows: range.endRow - range.startRow + 1,
    matchedRows, rows, nextOffset: following < matchedRows ? following : null
  };
}

/**
 * @param reader - Current committed state.
 * @param request - Source, optional predicates, and single-column reduction.
 * @returns Aggregate over the complete matching range.
 */
export function aggregateWorkbookRows(reader: WorkbookQueryReader, request: WorkbookAggregateRequest): WorkbookAggregate {
  const { range, column, op, where = [] } = request;
  checkWorkbookQueryColumn(range, column);
  if (!["sum", "count", "average", "min", "max"].includes(op)) throw new WorkbookError("invalid-input", "Unknown aggregation.");
  let matchedRows = 0;
  let numericCount = 0;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const row of matchingWorkbookRows(reader, range, where)) {
    matchedRows++;
    const value = queryWorkbookValue(reader.cell(range.sheetId, row, column));
    if (typeof value !== "number") continue;
    numericCount++;
    sum += value;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const values = { count: numericCount, sum, average: sum / numericCount, min, max };
  const value = numericCount === 0 && op !== "sum" && op !== "count" ? null : values[op];
  if (value !== null && !Number.isFinite(value)) throw new WorkbookError("calculation-failed", "The aggregate exceeds the supported number range.");
  return { revision: reader.revision, range: { ...range }, column, op, scannedRows: range.endRow - range.startRow + 1, matchedRows, numericCount, value };
}

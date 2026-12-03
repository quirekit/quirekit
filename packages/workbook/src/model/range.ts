import { WorkbookError } from "./error";
import type { WorkbookAddress, WorkbookRange } from "./types";

/** Excel worksheet row count. */
export const workbookRows = 1_048_576;

/** Excel worksheet column count. */
export const workbookColumns = 16_384;

/** Largest explicit cell rectangle to touch in a single workbook transaction. */
export const workbookTransactionCellLimit = 100_000;

/** Maximum number of commands published as one workbook transaction. */
export const workbookTransactionCommandLimit = 200;

const columnPattern = /^[A-Z]{1,3}$/i;
const cellPattern = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/i;

/**
 * @param address - Zero-based cell to validate.
 */
export function validateWorkbookAddress({ row, column }: Pick<WorkbookAddress, "row" | "column">): void {
  if (!Number.isSafeInteger(row) || row < 0 || row >= workbookRows
    || !Number.isSafeInteger(column) || column < 0 || column >= workbookColumns) {
    throw new WorkbookError("invalid-input", "The cell is outside the worksheet.");
  }
}

/**
 * @param range - Rectangle to validate before listing or editing cells.
 */
export function validateWorkbookRange(range: WorkbookRange): void {
  validateWorkbookAddress({ row: range.startRow, column: range.startColumn });
  validateWorkbookAddress({ row: range.endRow, column: range.endColumn });
  if (range.startRow > range.endRow || range.startColumn > range.endColumn) {
    throw new WorkbookError("invalid-input", "The worksheet range must be ordered from top left to bottom right.");
  }
}

/**
 * @param column - Excel column name such as AA.
 * @returns Zero-based column index.
 */
export function parseWorkbookColumn(column: string): number {
  if (!columnPattern.test(column)) throw new WorkbookError("invalid-input", "Use an Excel column name such as A or AA.");
  const upper = column.toUpperCase();
  let index = 0;
  for (let position = 0; position < upper.length; position++) index = index * 26 + upper.charCodeAt(position) - 64;
  validateWorkbookAddress({ row: 0, column: index - 1 });
  return index - 1;
}

/**
 * @param address - A1 address without a sheet name.
 * @returns Zero-based coordinates.
 */
function parseCell(address: string): Pick<WorkbookAddress, "row" | "column"> {
  const match = cellPattern.exec(address);
  if (!match) throw new WorkbookError("invalid-input", "Use an A1 address such as B2 or B2:D4.");
  return { column: parseWorkbookColumn(match[1]!), row: Number(match[2]) - 1 };
}

/**
 * Parses the user-visible A1 address within a known sheet.
 * @param sheetId - Stable worksheet identity.
 * @param a1 - A1 cell or ordered rectangular range.
 * @returns The corresponding zero-based rectangle.
 */
export function parseWorkbookRange(sheetId: string, a1: string): WorkbookRange {
  const separator = a1.indexOf(":");
  if (separator !== -1 && a1.indexOf(":", separator + 1) !== -1) {
    throw new WorkbookError("invalid-input", "Use a single rectangular A1 range.");
  }
  const start = parseCell(separator === -1 ? a1 : a1.slice(0, separator));
  const end = separator === -1 ? start : parseCell(a1.slice(separator + 1));
  const range = { sheetId, startRow: start.row, endRow: end.row, startColumn: start.column, endColumn: end.column };
  validateWorkbookRange(range);
  return range;
}

/**
 * @param column - Zero-based column.
 * @returns Excel column name.
 */
export function formatWorkbookColumn(column: number): string {
  validateWorkbookAddress({ row: 0, column });
  let remaining = column + 1;
  let label = "";
  while (remaining > 0) {
    const digit = (remaining - 1) % 26;
    label = String.fromCharCode(65 + digit) + label;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return label;
}

/**
 * @param range - Rectangle within one sheet.
 * @returns A1 address, without a worksheet qualifier.
 */
export function formatWorkbookRange(range: WorkbookRange): string {
  validateWorkbookRange(range);
  const first = formatWorkbookColumn(range.startColumn) + (range.startRow + 1);
  const last = formatWorkbookColumn(range.endColumn) + (range.endRow + 1);
  return first === last ? first : `${first}:${last}`;
}

/**
 * @param range - Ordered rectangle.
 * @returns Number of cells, including unused positions.
 */
export function workbookRangeSize(range: WorkbookRange): number {
  return (range.endRow - range.startRow + 1) * (range.endColumn - range.startColumn + 1);
}
/** @param a - First rectangular selection. @param b - Second rectangular selection. @returns Whether the two share a cell. */
export function workbookRangesOverlap(a: WorkbookRange, b: WorkbookRange): boolean {
  return a.sheetId === b.sheetId && a.startRow <= b.endRow && b.startRow <= a.endRow
    && a.startColumn <= b.endColumn && b.startColumn <= a.endColumn;
}

/** @param outer - Worksheet rectangle. @param inner - Rectangle to test. @returns Whether it contains the complete inner rectangle. */
export function workbookRangeContains(outer: WorkbookRange, inner: WorkbookRange): boolean {
  return outer.sheetId === inner.sheetId && outer.startRow <= inner.startRow && outer.endRow >= inner.endRow
    && outer.startColumn <= inner.startColumn && outer.endColumn >= inner.endColumn;
}

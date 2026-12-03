import { WorkbookError } from "../model/error";
import { validateWorkbookRange } from "../model/range";
import type { WorkbookCellRead, WorkbookRange, WorkbookValue } from "../model/types";
import type { WorkbookFilter, WorkbookQueryReader } from "./types";

/**
 * @param range - Source rectangle.
 * @param column - Absolute column.
 */
export function checkWorkbookQueryColumn(range: WorkbookRange, column: number): void {
  if (!Number.isInteger(column) || column < range.startColumn || column > range.endColumn) {
    throw new WorkbookError("invalid-input", "Choose a column within the query range.");
  }
}

/**
 * @param cell - Model value with calculation provenance.
 * @returns Typed source value.
 */
export function queryWorkbookValue(cell: WorkbookCellRead): WorkbookValue | null {
  if (cell.result.status !== "value") {
    const reason = cell.result.status === "error" ? cell.result.code : cell.result.status;
    throw new WorkbookError("calculation-unavailable", `Query requires a calculated value at row ${cell.row + 1}, column ${cell.column + 1} (${reason}).`);
  }
  return cell.result.value;
}

/**
 * @param input - Calculated cell.
 * @param filter - Verified comparison.
 * @returns Whether the row meets this predicate.
 */
function matches(input: WorkbookValue | null, filter: WorkbookFilter): boolean {
  const { op, value } = filter;
  if (op === "eq") return input === value;
  if (op === "ne") return input !== value;
  if (typeof input !== "number" || typeof value !== "number") return false;
  switch (op) {
    case "gt": return input > value;
    case "gte": return input >= value;
    case "lt": return input < value;
    case "lte": return input <= value;
  }
}

/**
 * @param reader - Committed workbook access.
 * @param range - Source rectangle.
 * @param filters - Predicates that all must match.
 * @returns Matching absolute rows in sheet order.
 */
export function* matchingWorkbookRows(
  reader: WorkbookQueryReader, range: WorkbookRange, filters: readonly WorkbookFilter[]
): Generator<number> {
  validateWorkbookRange(range);
  reader.checkSheet(range.sheetId);
  if (filters.length > 16) throw new WorkbookError("resource-limit", "A query may use at most 16 filters.");
  for (const filter of filters) {
    checkWorkbookQueryColumn(range, filter.column);
    if (filter.op !== "eq" && filter.op !== "ne" && !["gt", "gte", "lt", "lte"].includes(filter.op)
      || filter.op !== "eq" && filter.op !== "ne" && typeof filter.value !== "number"
      || typeof filter.value === "number" && !Number.isFinite(filter.value)) {
      throw new WorkbookError("invalid-input", "Use a supported comparison and a finite numeric operand for ordering filters.");
    }
  }
  for (let row = range.startRow; row <= range.endRow; row++) {
    if (filters.every(filter => matches(queryWorkbookValue(reader.cell(range.sheetId, row, filter.column)), filter))) yield row;
  }
}

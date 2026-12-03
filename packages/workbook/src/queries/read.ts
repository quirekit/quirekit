import { WorkbookError } from "../model/error";
import { validateWorkbookRange, workbookRangeSize } from "../model/range";
import type { WorkbookRange } from "../model/types";
import type { WorkbookQueryReader, WorkbookRangePage, WorkbookRangeReadOptions } from "./types";

/** Maximum number of cells projected by one query page. */
export const maxWorkbookPageCells = 200;

/**
 * @param options - Caller pagination.
 * @param defaultLimit - Page size if omitted.
 * @returns Validated offset and limit.
 */
export function workbookPage(options: WorkbookRangeReadOptions, defaultLimit: number): { offset: number; limit: number } {
  const { offset = 0, limit = defaultLimit } = options;
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > maxWorkbookPageCells) {
    throw new WorkbookError("invalid-input", `Pagination needs a nonnegative offset and a limit from 1 to ${maxWorkbookPageCells}.`);
  }
  return { offset, limit };
}

/**
 * @param reader - Current committed state.
 * @param range - Rectangular region.
 * @param options - Row-major pagination.
 * @returns Requested cells without traversing the rest of the rectangle.
 */
export function readWorkbookRange(reader: WorkbookQueryReader, range: WorkbookRange, options: WorkbookRangeReadOptions): WorkbookRangePage {
  validateWorkbookRange(range);
  reader.checkSheet(range.sheetId);
  const { offset, limit } = workbookPage(options, maxWorkbookPageCells);
  const width = range.endColumn - range.startColumn + 1;
  const totalCells = workbookRangeSize(range);
  const end = Math.min(totalCells, offset + limit);
  const cells = [];
  for (let index = offset; index < end; index++) {
    const { sheetId } = range;
    const row = range.startRow + Math.floor(index / width);
    const column = range.startColumn + index % width;
    const cell = reader.cell(sheetId, row, column);
    if (options.includeFormat) {
      const address = { sheetId, row, column };
      const conditionalColors = reader.conditionalColors?.(address);
      const conditionalIcon = reader.conditionalIcon?.(address);
      cells.push({ ...cell, format: reader.format(address), ...(conditionalColors && { conditionalColors }), ...(conditionalIcon && { conditionalIcon }) });
    } else cells.push(cell);
  }
  return { revision: reader.revision, range: { ...range }, totalCells, cells, nextOffset: end < totalCells ? end : null };
}

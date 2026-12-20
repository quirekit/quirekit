import { firstWorkbookRowAtOrAfter, workbookOutlineHides, type WorkbookDimensionAxis, type WorkbookRange,
  type WorkbookSession } from "@quirekit/workbook";
import type { GridClipboardDestination } from "../types";

/** @param workbook - Dimension and outline authority. @param range - Display bounds before any personal row mapping.
 * @param axis - Independent axis to compact. @param limit - Maximum positions needed for a single anchored copy.
 * @param filter - Display rows masked by the current filter.
 * @returns Visible positions in display order. A gap advances neither the clipboard matrix nor its repetition. */
export function visibleClipboardAxis(workbook: WorkbookSession, range: WorkbookRange, axis: WorkbookDimensionAxis,
  limit = Infinity, filter: readonly number[] = []): number[] {
  const { sheetId } = range;
  const outline = workbook.worksheetOutline(sheetId)?.[axis];
  const start = axis === "row" ? range.startRow : range.startColumn;
  const end = axis === "row" ? range.endRow : range.endColumn;
  const positions: number[] = [];
  let next = firstWorkbookRowAtOrAfter(filter, start);
  for (let position = start; position <= end && positions.length < limit; position++) {
    if (filter[next] === position) { next++; continue; }
    if (!workbookOutlineHides(outline, position) && !workbook.readAxisDimension(sheetId, axis, position).hidden) {
      positions.push(position);
    }
  }
  return positions;
}

/** @param target - Physical placement. @param index - Field in the compact matrix.
 * @returns Worksheet column for validation, format lookup and formula translation. */
export function clipboardColumn(target: GridClipboardDestination, index: number): number {
  return target.columns?.[index] ?? target.range.startColumn + index;
}

/** @param target - Actual visible rows and columns. @returns Replayable offsets for a visible paste or format brush. */
export function clipboardOffsets({ range, rows, columns }: GridClipboardDestination) {
  return {
    rowOffsets: rows.map(row => row - range.startRow),
    ...(columns && { columnOffsets: columns.map(column => column - range.startColumn) })
  };
}

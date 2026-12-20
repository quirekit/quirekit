import type { Worksheet } from "@univerjs/core";
import type { WorkbookAddress } from "@quirekit/workbook";
import { isGridActiveArea } from "../../selection/areas";
import type { WorkbookGridPosition } from "../../types";

/** @param index - Prior position on the axis. @param limit - Number of installed positions.
 * @param visible - Native layout's visibility. @returns The next visible coordinate, using the previous one at the end. */
function visibleIndex(index: number, limit: number, visible: (position: number) => boolean): number {
  if (visible(index)) return index;
  for (let next = index + 1; next < limit; next++) if (visible(next)) return next;
  for (let next = index - 1; next >= 0; next--) if (visible(next)) return next;
  return index;
}

/** @param position - Selection and scrolling body before a dimension change.
 * @param sheet - Newly installed native geometry. @param filter - Separate effective filter mask.
 * @returns Logical anchors relocated only when their former row or column became hidden. */
export function visibleGridPosition(position: WorkbookGridPosition, sheet: Worksheet, filter: ReadonlySet<number> | undefined): WorkbookGridPosition {
  /** @param address - Previous coordinate. @returns Equivalent visible point in the updated grid. */
  function resolve(address: WorkbookAddress): WorkbookAddress {
    return {
      sheetId: address.sheetId,
      row: visibleIndex(address.row, sheet.getRowCount(), row => !filter?.has(row) && sheet.getRowVisible(row)),
      column: visibleIndex(address.column, sheet.getColumnCount(), column => sheet.getColVisible(column))
    };
  }
  const { selection, viewport } = position;
  const cell = resolve(selection.cell);
  const range = { ...selection.range };
  if (cell.row < range.startRow || cell.row > range.endRow) range.startRow = range.endRow = cell.row;
  if (cell.column < range.startColumn || cell.column > range.endColumn) range.startColumn = range.endColumn = cell.column;
  const anchor = viewport && resolve(viewport);
  const secondary = selection.ranges?.filter(area => !isGridActiveArea(selection, area) && !isGridActiveArea({ range }, area));
  const ranges = secondary?.length ? [range, ...secondary] : undefined;
  return { selection: { range, cell, ...(selection.axis && { axis: selection.axis }), ...(ranges && { ranges }) }, viewport: anchor && viewport && { ...anchor,
    ...(anchor.row === viewport.row && viewport.rowOffset !== undefined && { rowOffset: viewport.rowOffset }),
    ...(anchor.column === viewport.column && viewport.columnOffset !== undefined && { columnOffset: viewport.columnOffset }) } };
}

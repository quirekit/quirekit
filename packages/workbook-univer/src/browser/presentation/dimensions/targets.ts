import { RANGE_TYPE } from "@univerjs/core";
import { workbookTransactionCommandLimit, type WorkbookDimensionAxis, type WorkbookRange } from "@quirekit/workbook";
import type { UniverGridWorksheet } from "../../types";

/** @param sheetId - Worksheet ID. @param axis - Dimension being sized.
 * @param index - Logical row or column index. @returns A command target for one position along the axis. */
export function gridHeadingRange(sheetId: string, axis: WorkbookDimensionAxis, index: number): WorkbookRange {
  const row = axis === "row" ? index : 0;
  const column = axis === "column" ? index : 0;
  return { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
}

/** @param sheet - Current worksheet. @param axis - Heading type. @param index - Hit-tested position.
 * @returns Heading ranges when the drag belongs to the selection, or the individual hit. */
export function gridHeadingTargets(sheet: UniverGridWorksheet, axis: WorkbookDimensionAxis, index: number): readonly WorkbookRange[] {
  const sheetId = sheet.getSheetId();
  const row = axis === "row";
  const type = row ? RANGE_TYPE.ROW : RANGE_TYPE.COLUMN;
  const selected = sheet.getSelection()?.getActiveRangeList().map(range => range.getRange())
    .filter(range => range.rangeType === type) ?? [];
  const hit = selected.some(range => index >= (row ? range.startRow : range.startColumn)
    && index <= (row ? range.endRow : range.endColumn));
  return hit ? selected.map(range => ({ ...range, sheetId })) : [gridHeadingRange(sheetId, axis, index)];
}

/** @param axis - Measured heading type. @param ranges - Selection rectangles from the active sheet.
 * @returns Distinct positions that can be published as one workbook edit. */
export function gridFitPositions(axis: WorkbookDimensionAxis, ranges: readonly WorkbookRange[]): ReadonlySet<number> {
  const rows = axis === "row";
  const positions = new Set<number>();
  for (const range of ranges) {
    const first = rows ? range.startRow : range.startColumn;
    const last = rows ? range.endRow : range.endColumn;
    if (last - first >= workbookTransactionCommandLimit) throw fitLimitError();
    for (let index = first; index <= last; index++) {
      positions.add(index);
      if (positions.size > workbookTransactionCommandLimit) throw fitLimitError();
    }
  }
  return positions;
}

/** @returns The atomic transaction limit expressed in worksheet terms. */
function fitLimitError(): Error {
  return new Error(`每次最多可自动调整 ${workbookTransactionCommandLimit} 行或列。`);
}

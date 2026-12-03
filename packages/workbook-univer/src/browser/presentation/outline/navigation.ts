import { workbookOutlineHidden, workbookOutlineSpanAt, type WorkbookDimensionAxis,
  type WorkbookWorksheetDimensionChange } from "@quirekit/workbook";
import type { WorkbookGridPosition } from "../../types";

/** @param position - Previous sheet camera and selection. @param dimensions - Published group state at matching coordinates.
 * @returns A camera that reveals newly opened details adjoining the former first visible heading. */
export function revealAdjacentOutlineDetails(position: WorkbookGridPosition, dimensions: WorkbookWorksheetDimensionChange): WorkbookGridPosition {
  const { viewport } = position;
  if (!viewport || viewport.sheetId !== dimensions.sheetId) return position;
  const { before, after } = dimensions;

  /** @param axis - Unfolded sheet dimension. @returns The first newly open detail or former camera origin. */
  function reopen(axis: WorkbookDimensionAxis): number {
    const index = viewport![axis];
    const previous = workbookOutlineSpanAt(workbookOutlineHidden(before.outline?.[axis]), index - 1);
    if (!previous || previous.last !== index - 1) return index;
    const folded = workbookOutlineHidden(after.outline?.[axis]);
    let candidate = previous.first;
    while (candidate < index) {
      const covered = workbookOutlineSpanAt(folded, candidate);
      if (!covered) return candidate;
      candidate = covered.last + 1;
    }
    return index;
  }

  const row = reopen("row"), column = reopen("column");
  return row === viewport.row && column === viewport.column ? position : { ...position, viewport: { ...viewport, row, column } };
}

import { workbookAxisLength } from "../../structure/map";
import type { WorkbookAxisMove } from "../../structure/types";
import type { WorkbookWorksheetDimensions } from "../dimensions/types";
import type { WorkbookDrawingAnchor, WorkbookDrawingPoint, WorkbookSheetAppearance } from "../types";
import { createWorkbookDrawingProjection } from "./layout";
import type { WorkbookDrawingAxisMove } from "./types";

/** @param move - Whole-axis operation. @param appearance - Original retained layout.
 * @param dimensions - Original authored geometry.
 * @returns Drawing edit that can measure a trailing edge outside the marker index space. */
export function workbookDrawingAxisMove(move: WorkbookAxisMove, appearance: WorkbookSheetAppearance | undefined,
  dimensions: WorkbookWorksheetDimensions): WorkbookDrawingAxisMove {
  const { axis, index, count, destination, sheetId } = move;
  if (destination + count !== workbookAxisLength(axis)) return move;
  let size: number | undefined;
  return { ...move, outerEdgeOffset() {
    if (size !== undefined) return size;
    const cell = index + count - 1;
    const from = { row: 0, column: 0, x: 0, y: 0, [axis]: cell };
    const to = { ...from, [axis]: cell + 1 };
    const rect = createWorkbookDrawingProjection(appearance, dimensions).bounds({ sheetId, from, to });
    size = Math.max(1, axis === "row" ? rect.height : rect.width);
    return size;
  } };
}

/** @param anchor - Current two-cell placement. @param move - Original source and final destination.
 * @returns The remapped rectangle and whether the two markers exchanged order on the moved axis. */
export function moveWorkbookDrawingAnchor(anchor: WorkbookDrawingAnchor, move: WorkbookDrawingAxisMove) {
  if (anchor.sheetId !== move.sheetId) return { anchor, reversed: false };
  const { axis, index, count, destination } = move;
  const offset = axis === "row" ? "y" : "x";
  const limit = workbookAxisLength(axis);

  /** @param point - Original marker. @param trailing - Whether it is the frame's trailing edge.
   * @returns The updated marker or the original marker outside the moved source. */
  function map(point: WorkbookDrawingPoint, trailing: boolean): WorkbookDrawingPoint {
    const position = point[axis];
    // A zero-offset trailing marker belongs to the preceding covered cell.
    const owner = position - Number(trailing && point[offset] === 0 && position > anchor.from[axis]);
    if (owner < index || owner >= index + count) return point;
    const next = position + destination - index;
    return next < limit ? { ...point, [axis]: next }
      : { ...point, [axis]: limit - 1, [offset]: move.outerEdgeOffset?.() ?? 1 };
  }

  const from = map(anchor.from, false), to = map(anchor.to, true);
  if (from === anchor.from && to === anchor.to) return { anchor, reversed: false };
  const reversed = (to[axis] - from[axis] || to[offset] - from[offset]) < 0;
  if (!reversed) return { anchor: { ...anchor, from, to }, reversed };
  return { anchor: { ...anchor,
    from: { ...from, [axis]: to[axis], [offset]: to[offset] },
    to: { ...to, [axis]: from[axis], [offset]: from[offset] }
  }, reversed };
}

import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { mapWorkbookAxisPosition, workbookAxisLength } from "../../structure/map";
import type { WorkbookAxisSplice } from "../../structure/types";
import type { WorkbookDrawingAnchor, WorkbookDrawingPoint } from "../types";
import { moveWorkbookDrawingAnchor } from "./move";
import type { WorkbookDrawingAxisMove } from "./types";

/** @param anchor - Sheet-relative drawing corners. @returns Cells covered by the drawing. */
export function workbookDrawingAnchorRange({ sheetId, from, to }: WorkbookDrawingAnchor): WorkbookRange {
  return {
    sheetId, startRow: from.row, startColumn: from.column,
    endRow: Math.max(from.row, to.row - (to.y === 0 ? 1 : 0)),
    endColumn: Math.max(from.column, to.column - (to.x === 0 ? 1 : 0))
  };
}

/** @param point - Grid marker. @returns Validated marker at native EMU precision. */
function copyPoint({ row, column, x, y }: WorkbookDrawingPoint): WorkbookDrawingPoint {
  validateWorkbookAddress({ row, column });
  if (![x, y].every(offset => Number.isFinite(offset) && offset >= 0 && offset <= 100000)) {
    throw new WorkbookError("invalid-input", "Drawing anchor offsets must be finite, nonnegative CSS pixels.");
  }
  return Object.freeze({ row, column, x: Math.round(x * 9525) / 9525, y: Math.round(y * 9525) / 9525 });
}

/** @param anchor - Proposed native rectangle. @param allowFlat - Permit one coincident axis for open lines.
 * @param allowPoint - Permit both axes to coincide for attached lines.
 * @returns Immutable ordered geometry. */
export function copyWorkbookDrawingAnchor({ sheetId, from: first, to: last }: WorkbookDrawingAnchor, allowFlat = false, allowPoint = false): WorkbookDrawingAnchor {
  const from = copyPoint(first), to = copyPoint(last);
  if (typeof sheetId !== "string" || !sheetId) throw new WorkbookError("invalid-input", "A drawing must belong to a worksheet.");
  const across = to.column - from.column || to.x - from.x;
  const down = to.row - from.row || to.y - from.y;
  if (allowFlat ? across < 0 || down < 0 || (!allowPoint && !across && !down) : across <= 0 || down <= 0) {
    throw new WorkbookError("invalid-input", "The drawing's bottom right corner must follow its top left corner on both axes.");
  }
  return Object.freeze({ sheetId, from, to });
}

/** @param anchor - Placement before an axis edit. @param edit - Native worksheet edit.
 * @returns Both markers mapped to the surviving grid. */
export function relocateWorkbookDrawingAnchor(anchor: WorkbookDrawingAnchor, edit: WorkbookAxisSplice | WorkbookDrawingAxisMove): WorkbookDrawingAnchor {
  if (edit.kind === "move") {
    const { anchor: next } = moveWorkbookDrawingAnchor(anchor, edit);
    const offset = edit.axis === "row" ? "y" : "x";
    if (next !== anchor && next.from[edit.axis] === next.to[edit.axis] && next.from[offset] === next.to[offset]) {
      throw new WorkbookError("command-unavailable", "移动会使绘图对象的两边重合，请先调整对象的位置。");
    }
    return next;
  }
  const splice = edit;
  if (anchor.sheetId !== splice.sheetId) return anchor;
  /** @param point - Existing marker. @returns Its nearest surviving cell and offset. */
  function marker(point: WorkbookDrawingPoint): WorkbookDrawingPoint {
    const position = mapWorkbookAxisPosition(point[splice.axis], splice);
    const fallback = Math.min(splice.index, workbookAxisLength(splice.axis) - 1);
    return { ...point, [splice.axis]: position ?? fallback,
      ...(position === null && (splice.axis === "row" ? { y: 0 } : { x: 0 })) };
  }
  return { ...anchor, from: marker(anchor.from), to: marker(anchor.to) };
}

/** @param rotation - Proposed clockwise degrees. @returns Native angle precision, omitting the identity rotation. */
export function copyWorkbookDrawingRotation(rotation: number | undefined): number | undefined {
  if (rotation === undefined) return;
  if (!Number.isFinite(rotation)) throw new WorkbookError("invalid-input", "Drawing rotation must be a finite number of degrees.");
  const turn = 360 * 60_000;
  const units = Math.round((rotation % 360) * 60_000);
  const canonical = (units + turn) % turn;
  return canonical ? canonical / 60_000 : undefined;
}

/** @param order - Optional native stacking order. */
export function assertWorkbookDrawingOrder(order: number | undefined): void {
  if (order !== undefined && (!Number.isSafeInteger(order) || order < 0)) {
    throw new WorkbookError("invalid-input", "Drawing order must be a nonnegative integer.");
  }
}

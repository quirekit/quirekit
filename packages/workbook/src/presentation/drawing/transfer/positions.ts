import type { DrawingFrameRect } from "@quirekit/drawing-geometry";
import { WorkbookError } from "../../../model/error";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookDrawingAnchor } from "../../types";
import type { WorkbookDrawingProjection } from "../types";

/** @param frames - Unscaled frames within the same source coordinate space.
 * @param target - Destination origin cell. @param projection - Destination's authored geometry.
 * @returns Destination anchors in the input order, preserving frame sizes and spacing. */
export function placeWorkbookTransferredDrawings(frames: readonly DrawingFrameRect[], target: WorkbookRange,
  projection: WorkbookDrawingProjection): readonly WorkbookDrawingAnchor[] {
  const { sheetId, startRow: row, startColumn: column } = target;
  const cell = { row, column, x: 0, y: 0 };
  const origin = projection.bounds({ sheetId, from: cell, to: cell });
  const left = Math.min(...frames.map(frame => frame.x)), top = Math.min(...frames.map(frame => frame.y));
  return frames.map(frame => {
    const x = origin.x + frame.x - left, y = origin.y + frame.y - top;
    const anchor = { sheetId, from: projection.marker({ x, y }), to: projection.marker({ x: x + frame.width, y: y + frame.height }) };
    const fitted = projection.bounds(anchor);
    // Marker conversion rounds to native drawing precision and clamps at the outer worksheet edge.
    if (Math.abs(x - fitted.x) > 1 / 9525 || Math.abs(y - fitted.y) > 1 / 9525
      || Math.abs(frame.width - fitted.width) > 1 / 9525 || Math.abs(frame.height - fitted.height) > 1 / 9525) {
      throw new WorkbookError("invalid-input", "目标工作表没有足够空间放置这些绘图对象。");
    }
    return anchor;
  });
}

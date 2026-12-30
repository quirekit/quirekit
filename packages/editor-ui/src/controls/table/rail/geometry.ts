import type { QuireMountedCapabilityRect } from "@quirekit/core";

/**
 * @param rect - Grid edge in workspace coordinates.
 * @returns Positioned guide for a cell edge without painted borders.
 */
export function createEditorUITableGridGuideStyle(rect: QuireMountedCapabilityRect) {
  return {
    left: `${rect.left}px`, top: `${rect.top}px`,
    width: `${rect.right - rect.left}px`, height: `${rect.bottom - rect.top}px`
  };
}

/**
 * @param rect - Table border box in workspace scrolling coordinates.
 * @param rowBackground - Projected row selection paint.
 * @param columnBackground - Projected column selection paint.
 * @returns The three neighboring rails relative to the same outer corner.
 */
export function createEditorUITableRailStyles(rect: QuireMountedCapabilityRect, rowBackground: string, columnBackground: string) {
  const corner = { left: `${rect.left - 13}px`, top: `${rect.top - 13}px` };
  return {
    corner,
    column: { left: `${rect.left}px`, top: corner.top, width: `${rect.right - rect.left}px`,
      backgroundImage: columnBackground, pointerEvents: "auto" as const },
    row: { left: corner.left, top: `${rect.top}px`, height: `${rect.bottom - rect.top}px`,
      backgroundImage: rowBackground, pointerEvents: "auto" as const }
  };
}

/** A rail's thickness, its space from the table and the thinnest a column rail gets. */
const RAIL_AXIS = 10;
const RAIL_GAP = 3;
const RAIL_THINNEST = 4;

/**
 * How much of the column rail's top is cut off while the pointer is not on it:
 * what the text above leaves no room for.
 * @param room - Pixels between the ink of the text above and the table's top.
 * @returns The cut in pixels, or undefined where the whole rail fits.
 */
export function editorUITableColumnRailInset(room: number | undefined): number | undefined {
  if (room === undefined || room >= RAIL_GAP + RAIL_AXIS) return undefined;
  return RAIL_AXIS - Math.min(RAIL_AXIS, Math.max(RAIL_THINNEST, room - RAIL_GAP));
}

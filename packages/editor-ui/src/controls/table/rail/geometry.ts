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

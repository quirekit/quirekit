import type { EditorRulerMarginConstraint, EditorRulerMargins } from "./types";

/**
 * Converts a page-relative x coordinate into page units.
 * @param x - Page-relative CSS pixel position. @param pageWidthPixels - Rendered paper width. @param pageWidth - Paper width in page units.
 * @returns Page-relative position in page units.
 */
export function editorRulerPixelsToUnits(x: number, pageWidthPixels: number, pageWidth: number): number {
  if (pageWidthPixels <= 0 || pageWidth <= 0) return 0;
  return x / pageWidthPixels * pageWidth;
}

/**
 * Snaps a value to a step unless the precision modifier is held.
 * @param value - Raw value. @param step - Snapping interval. @param precise - Whether snapping is off.
 * @param resolution - Smallest stored increment, one page unit by default.
 * @returns Snapped value, rounded to the resolution when precise.
 */
export function snapEditorRulerValue(value: number, step: number, precise: boolean, resolution = 1): number {
  return precise ? roundTo(value, resolution) : Math.round(value / step) * step;
}

/**
 * Clamps one dragged margin while preserving the opposite margin.
 * @param side - Margin being dragged. @param value - Snapped candidate. @param constraint - Page and body-width constraints.
 * @param resolution - Smallest stored increment, one page unit by default.
 * @returns Complete horizontal margins.
 */
export function constrainEditorRulerMargin(side: "left" | "right", value: number, constraint: EditorRulerMarginConstraint, resolution = 1): EditorRulerMargins {
  const opposite = side === "left" ? constraint.right : constraint.left;
  const maximum = Math.max(0, constraint.pageWidth - constraint.minimumBodyWidth - opposite);
  const next = Math.min(Math.max(0, roundTo(value, resolution)), maximum);
  return side === "left" ? { left: next, right: constraint.right } : { left: constraint.left, right: next };
}

/** @param value - Raw value. @param resolution - Increment. @returns Value rounded to the increment. */
function roundTo(value: number, resolution: number): number {
  return Math.round(value / resolution) * resolution;
}

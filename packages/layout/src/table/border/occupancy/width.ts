import { resolveQuireBorderLineBand } from "../../../border-line/lines";
import { normalizeQuireBorderStyleName } from "../../../border-line/styles";
import { isConcreteQuireTableBorder, resolveQuireTableBorderWidth } from "../style";
import type { QuireTableBorder } from "../../types";

/** CSS pixels per point at 96 DPI. */
const pixelsPerPoint = 4 / 3;

/**
 * Measured room of the styles painted as one line but laid out wider, from their nominal width; other styles take
 * the room of their own lines.
 */
const bandByStyle = new Map<string, (width: number) => number>([
  ["threedemboss", width => width * 2],
  ["threedengrave", width => width * 2],
  ["doublewave", () => 5.25 * pixelsPerPoint],
  // Word draws a thin wave 3.75 pt tall and a 3 pt one at its own width.
  ["wave", width => width < 3 * pixelsPerPoint ? 3.75 * pixelsPerPoint : width]
]);

/**
 * Resolves how much layout space a border takes across its line, including its spacing to the text.
 * @param border - Effective border of one edge, or null when there is none.
 * @returns Occupied width in CSS pixels; zero for an absent or hidden border.
 */
export function resolveQuireTableBorderOccupancy(border: QuireTableBorder | null | undefined): number {
  if (!border || !isConcreteQuireTableBorder(border)) return 0;
  const spacing = typeof border.spacing === "number" && Number.isFinite(border.spacing) ? Math.max(0, border.spacing) : 0;
  return resolveQuireTableBorderBand(border) + spacing;
}

/**
 * Resolves the band a border's strokes fill across its line, without its spacing to the text.
 * @param border - Effective border of one edge, or null when there is none.
 * @returns Band width in CSS pixels; zero for an absent or hidden border.
 */
export function resolveQuireTableBorderBand(border: QuireTableBorder | null | undefined): number {
  if (!border || !isConcreteQuireTableBorder(border)) return 0;
  const width = resolveQuireTableBorderWidth(border);
  return bandByStyle.get(normalizeQuireBorderStyleName(border.style))?.(width) ?? resolveQuireBorderLineBand(border.style, width);
}

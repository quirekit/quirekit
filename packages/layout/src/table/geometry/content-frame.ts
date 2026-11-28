import { resolveQuireTableCellInsets } from "../metrics";
import type { QuireTableSourceCell, QuireTableCellGeometry, QuireTableLayoutInput } from "../types";
import { resolveQuireWritingModeFrame } from "../../writing-mode/frame";
import type { QuireVerticalWritingMode } from "../../writing-mode/types";

/** Fractional line widths leave float residue; content within this many CSS pixels still fits. */
const verticalOverflowTolerance = 0.001;

/**
 * Lays out a vertical cell's content in its logical frame once row heights are final.
 *
 * The line length is the physical content height and the column extent the
 * physical content width; vertical alignment then works along the column
 * extent exactly as it does along a horizontal cell's height.
 *
 * @param input - Table layout input carrying the content measurer.
 * @param cell - Vertical source cell.
 * @param contentRect - Final physical content rectangle.
 * @param writingMode - Vertical writing mode of the cell.
 * @returns Logical content layout rectangle, overflow flag and writing mode.
 */
export function layoutVerticalCellContent(
  input: QuireTableLayoutInput,
  cell: QuireTableSourceCell,
  contentRect: QuireTableCellGeometry["contentRect"],
  writingMode: QuireVerticalWritingMode
): {
  readonly contentLayoutRect: NonNullable<QuireTableCellGeometry["contentLayoutRect"]>;
  readonly clipsOverflow: boolean;
  readonly writingMode: QuireVerticalWritingMode;
} {
  const logical = resolveQuireWritingModeFrame(contentRect, writingMode).logical;
  const measured = input.measureContent(cell, logical);
  return {
    contentLayoutRect: alignCellContentRect(cell, logical, measured.height) ?? logical,
    clipsOverflow: measured.height > logical.height + verticalOverflowTolerance,
    writingMode
  };
}

/**
 * Resolves the content origin for normalized vertical alignment.
 *
 * @param cell - Source cell carrying vertical alignment metadata.
 * @param contentRect - Full cell content area used for clipping.
 * @param measuredHeight - Measured recursive content height.
 * @returns Content layout rectangle, or undefined for top alignment.
 */
export function alignCellContentRect(
  cell: QuireTableSourceCell,
  contentRect: QuireTableCellGeometry["contentRect"],
  measuredHeight: number
): QuireTableCellGeometry["contentLayoutRect"] {
  const freeSpace = Math.max(0, contentRect.height - measuredHeight);

  if (freeSpace === 0 || cell.verticalAlign === null || cell.verticalAlign === "top") {
    return undefined;
  }

  const offset = cell.verticalAlign === "bottom"
    ? freeSpace
    : freeSpace / 2;

  return {
    ...contentRect,
    y: contentRect.y + offset,
    height: Math.max(0, contentRect.height - offset)
  };
}

/**
 * Insets a full cell rectangle to its content rectangle.
 *
 * @param input - Table layout constraints.
 * @param cell - Source cell whose margin metadata should be applied.
 * @param rect - Full cell rectangle.
 * @param constrainOrigin - Keeps a final empty clip within a very short cell.
 * @returns Content rectangle inside padding and border.
 */
export function insetCellRect(
  input: QuireTableLayoutInput,
  cell: QuireTableSourceCell,
  rect: QuireTableCellGeometry["rect"],
  constrainOrigin = false
): QuireTableCellGeometry["contentRect"] {
  const insets = resolveQuireTableCellInsets(input, cell, rect);

  return {
    x: rect.x + insets.left,
    y: rect.y + (constrainOrigin ? Math.min(insets.top, rect.height) : insets.top),
    width: Math.max(0, rect.width - insets.left - insets.right),
    height: Math.max(0, rect.height - insets.top - insets.bottom)
  };
}

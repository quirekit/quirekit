import type { QuireTableBorder } from "../../types";
import { resolveQuireBorderLineBand, resolveQuireBorderLines } from "../../../border-line/lines";
import { resolveQuireTableBorderWidth } from "../style";
import type { QuireTableBorderPaint } from "../../types";

const borderStrokeEpsilon = 0.001;

/**
 * Expands one border paint into the stroke lines required by its style.
 *
 * @param border - Normalized border metadata.
 * @param paint - Base border paint on the resolved physical edge.
 * @returns One or more renderer-neutral line paints for the border style.
 */
export function expandQuireTableBorderPaintStrokes(
  border: QuireTableBorder,
  paint: QuireTableBorderPaint
): readonly QuireTableBorderPaint[] {
  // A style painted as one line stays centred in its band, which may be wider than the line.
  const width = resolveQuireTableBorderWidth(border);
  const lines = resolveQuireBorderLines(border.style, width);
  if (lines.length === 1) return [paint];

  // Styles name their lines from the bottom and the right, while offsets grow along the line's normal.
  const half = resolveQuireBorderLineBand(border.style, width) / 2;
  const centers = lines.map(line => ({ offset: line.start + line.width / 2 - half, width: line.width }));
  const ordered = normalFollowsStyleName(paint) ? centers : centers.reverse().map(line => ({ ...line, offset: -line.offset }));
  return ordered.map((line, index) => createOffsetBorderPaint(paint, line.offset, line.width, index));
}

/**
 * Tells whether a line's normal, `(-dy, dx)`, points up, or left for a vertical line, as its style names its strokes.
 *
 * @param paint - Base border paint.
 * @returns Whether strokes in name order have growing offsets.
 */
function normalFollowsStyleName(paint: QuireTableBorderPaint): boolean {
  const across = paint.to.x - paint.from.x;
  return Math.abs(across) <= borderStrokeEpsilon ? paint.to.y > paint.from.y : across < 0;
}

/**
 * Creates one parallel line paint from a base border paint.
 *
 * @param paint - Base border paint.
 * @param offset - Offset from the base line along the line normal.
 * @param lineWidth - Stroke width for the parallel line.
 * @param index - Zero-based stroke index used for stable ids.
 * @returns Offset border paint.
 */
function createOffsetBorderPaint(
  paint: QuireTableBorderPaint,
  offset: number,
  lineWidth: number,
  index: number
): QuireTableBorderPaint {
  const deltaX = paint.to.x - paint.from.x;
  const deltaY = paint.to.y - paint.from.y;
  const length = Math.hypot(deltaX, deltaY);

  if (length <= borderStrokeEpsilon) {
    return {
      ...paint,
      id: `${paint.id}#stroke-${index}`,
      lineWidth
    };
  }

  const normalX = -deltaY / length;
  const normalY = deltaX / length;

  return {
    ...paint,
    id: `${paint.id}#stroke-${index}`,
    from: {
      x: paint.from.x + (normalX * offset),
      y: paint.from.y + (normalY * offset)
    },
    to: {
      x: paint.to.x + (normalX * offset),
      y: paint.to.y + (normalY * offset)
    },
    lineWidth
  };
}

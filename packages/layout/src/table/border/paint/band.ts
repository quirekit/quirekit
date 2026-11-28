import { resolveQuireTableBorderBand } from "../occupancy/width";
import type { QuireResolvedTableBorderSegment, QuireTableGeometrySnapshot } from "../../types";

/** Tolerance for matching a horizontal line to the fragment's bottom edge. */
const bandEpsilon = 0.001;

/**
 * Prepares the band offsets of one table fragment's horizontal lines.
 *
 * A horizontal line sits in the space table layout reserved for it: below the grid line, inside the row it tops, or
 * above the table's bottom edge. Vertical lines and separated borders stay centred on their grid line. The bottom
 * edge is computed once per fragment because every horizontal segment compares against it.
 *
 * @param snapshot - Table fragment being painted.
 * @returns Offset of a segment's stroke centre from its grid line.
 */
export function createHorizontalBandOffsetResolver(
  snapshot: QuireTableGeometrySnapshot
): (border: QuireResolvedTableBorderSegment) => number {
  let bottom: number | undefined;
  return (border) => {
    const { from, to } = border.line;
    if (Math.abs(from.y - to.y) > bandEpsilon || (snapshot.cellSpacing ?? 0) > 0 || snapshot.rows.length === 0) return 0;
    const half = resolveQuireTableBorderBand(border.border) / 2;
    bottom ??= resolveRowsBottom(snapshot);
    return Math.abs(from.y - bottom) <= bandEpsilon ? -half : half;
  };
}

/**
 * Finds the lowest row edge of a table fragment.
 *
 * @param snapshot - Table fragment with at least one row.
 * @returns Bottom edge of the lowest row.
 */
function resolveRowsBottom(snapshot: QuireTableGeometrySnapshot): number {
  let bottom = Number.NEGATIVE_INFINITY;
  for (const row of snapshot.rows) bottom = Math.max(bottom, row.rect.y + row.rect.height);
  return bottom;
}

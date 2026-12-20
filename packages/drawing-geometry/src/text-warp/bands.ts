import type { DrawingWarpGeometry } from "./types";

/**
 * Fit one typographic scale across all occupied boundary pairs. The shorter
 * middle strip of a button can be the limiting row even with fewer letters.
 * @param geometry - Evaluated envelope with independent boundary lengths.
 * @param rows - Original line spans, including spacing and outline bearings.
 * @returns Row ranges and the source width that occupies each complete band.
 */
export function fitWarpBands(geometry: DrawingWarpGeometry, rows: readonly { left: number; right: number }[]) {
  const count = geometry.paths.length / 2;
  const groups = [];
  let next = 0, scale = Infinity;
  for (let band = 0; band < count && next < rows.length; band++) {
    const first = next;
    const end = first + Math.ceil((rows.length - first) / (count - band));
    let left = Infinity, right = -Infinity;
    for (; next < end; next++) {
      left = Math.min(left, rows[next]!.left);
      right = Math.max(right, rows[next]!.right);
    }
    const length = (geometry.paths[band * 2]!.length + geometry.paths[band * 2 + 1]!.length) / 2;
    if (right > left && length > 0) scale = Math.min(scale, length / (right - left));
    groups.push({ first, end, left, right, length });
  }
  return groups.map(group => ({ ...group, width: Math.max(group.right - group.left, group.length / scale) }));
}

/**
 * @param align - Explicit alignment, or inferred from the source coordinates.
 * @param free - Unused width of the source line.
 * @param offset - Leading space in the source layout.
 * @returns Fraction of unused width placed before the row.
 */
export function warpAlignment(align: "start" | "center" | "end" | undefined, free: number, offset: number): number {
  if (align === "start") return 0;
  if (align === "end") return 1;
  return align === "center" || free <= 1e-6 ? 0.5 : Math.max(0, Math.min(1, offset / free));
}

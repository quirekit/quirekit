import type { SimpleLayout } from "./types";

/** One fold line vertex in vendor world coordinates. */
type FoldPoint = readonly [number, number];

/**
 * @param list - Vertices of one elbow connector; the vendor rounds only the last corner.
 * @param radius - Theme corner radius.
 * @returns Radius no longer than either segment meeting at that corner.
 */
export function foldLineRadius(list: readonly (FoldPoint | string)[], radius: number): number {
  if (list.length < 3 || !(radius > 0)) return radius;
  const [start, center, end] = list.slice(-3);
  if (!Array.isArray(start) || !Array.isArray(center) || !Array.isArray(end)) return radius;
  const length = (a: FoldPoint, b: FoldPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  return Math.min(radius, length(start as FoldPoint, center as FoldPoint), length(center as FoldPoint, end as FoldPoint));
}

/**
 * Keeps elbow corners from overshooting a segment shorter than the theme radius.
 * @param layout - Layout object of the current renderer; recreated on every layout switch.
 */
export function installSimpleFoldLine(layout: SimpleLayout): void {
  const fold = layout.createFoldLine.bind(layout);
  /** @param list - Connector vertices. @returns Vendor SVG path drawn with the bounded radius. */
  layout.createFoldLine = list => {
    // The vendor reads the radius from its theme on every call; it is lowered for
    // this synchronous call only and restored before any other connector is drawn.
    const theme = layout.mindMap.themeConfig, radius = theme.lineRadius;
    theme.lineRadius = foldLineRadius(list, radius);
    try { return fold(list); } finally { theme.lineRadius = radius; }
  };
}

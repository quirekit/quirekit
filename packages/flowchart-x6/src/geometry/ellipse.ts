/**
 * Continues a path along an axis-aligned ellipse in quarter turns. X6 drops the end of an arc wider than 120 degrees
 * when it reads a contour to find where a connector meets it, so contours are never drawn with wider arcs.
 * @param rx - Horizontal radius. @param ry - Vertical radius. @param sweep - 1 for clockwise, 0 for counterclockwise.
 * @param points - End of each quarter as x, y pairs.
 * @returns Arc commands from the current point through every end.
 */
export function quarterArcs(rx: number, ry: number, sweep: 0 | 1, ...points: readonly (readonly [number, number])[]): string {
  return points.map(([x, y]) => `A${rx} ${ry} 0 0 ${sweep} ${x} ${y}`).join(" ");
}
/** @param cx - Center x. @param cy - Center y. @param rx - Horizontal radius. @param ry - Vertical radius. @returns Closed ellipse starting at its left. */
export function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy} ${quarterArcs(rx, ry, 0, [cx, cy + ry], [cx + rx, cy], [cx, cy - ry], [cx - rx, cy])} Z`;
}

import type { QuirePoint } from "../geometry";

/** Lines sampled in each row of pixels; along a line the coverage is exact. */
const linesPerPixel = 4;

/** Pixels laid over a part of the canvas. */
export interface QuirePixelGrid {
  /** Left edge in canvas coordinate space. */
  readonly x: number;
  /** Top edge in canvas coordinate space. */
  readonly y: number;
  /** Pixels per coordinate unit. */
  readonly scale: number;
  /** Pixels in a row. */
  readonly width: number;
  /** Rows. */
  readonly height: number;
}

/**
 * Measures how much of each pixel a set of polygons covers.
 *
 * @param polygons - Polygons in canvas coordinate space.
 * @param grid - Pixels to fill.
 * @param rule - Rule deciding what lies inside.
 * @returns Coverage from 0 through 1, row by row.
 */
export function coverQuirePolygons(polygons: readonly (readonly QuirePoint[])[], grid: QuirePixelGrid, rule: "evenodd" | "nonzero"): Float32Array {
  const { width, height, scale } = grid, coverage = new Float32Array(width * height);
  const crossings: { x: number; turn: number }[][] = Array.from({ length: height * linesPerPixel }, () => []);
  for (const polygon of polygons) polygon.forEach((corner, index) => {
    const next = polygon[(index + 1) % polygon.length]!;
    const [a, b, turn] = corner.y <= next.y ? [corner, next, 1] : [next, corner, -1];
    /** @param y - Canvas position. @returns Position in sampled lines, whose centers lie at whole numbers. */
    const line = (y: number): number => (y - grid.y) * scale * linesPerPixel - 0.5;
    const from = line(a.y), to = line(b.y);
    for (let row = Math.max(0, Math.ceil(from)); row < Math.min(crossings.length, Math.ceil(to)); row += 1) {
      crossings[row]!.push({ x: (a.x + (b.x - a.x) * (row - from) / (to - from) - grid.x) * scale, turn });
    }
  });
  crossings.forEach((line, row) => {
    line.sort((one, two) => one.x - two.x);
    const start = Math.floor(row / linesPerPixel) * width;
    let winding = 0;
    line.forEach(({ x, turn }, index) => {
      winding += turn;
      const next = line[index + 1];
      if (!next || (rule === "evenodd" ? index % 2 === 1 : winding === 0)) return;
      const left = Math.max(0, x), right = Math.min(width, next.x);
      for (let column = Math.floor(left); column < right; column += 1) {
        coverage[start + column]! += (Math.min(right, column + 1) - Math.max(left, column)) / linesPerPixel;
      }
    });
  });
  return coverage;
}

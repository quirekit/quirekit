import type { DrawingGeometryPoint as Point, DrawingGeometrySegment as Segment } from "../evaluation/types";
import type { DrawingWarpBox } from "./types";

/**
 * Visits the interior extrema of one cubic coordinate, including degree reductions.
 * @param a - Initial coordinate.
 * @param b - First control.
 * @param c - Second control.
 * @param d - End coordinate.
 * @param include - Extent accumulator.
 */
function extrema(a: number, b: number, c: number, d: number, include: (v: number) => void): void {
  const p = -a + 3 * b - 3 * c + d, q = 2 * (a - 2 * b + c), r = b - a;
  /** @param t - Candidate extremum parameter. */
  function check(t: number): void {
    if (t > 0 && t < 1) include(((p * t + 1.5 * q) * t + 3 * r) * t + a);
  }
  if (Math.abs(p) < 1e-10) {
    if (q !== 0) check(-r / q);
    return;
  }
  const discriminant = q * q - 4 * p * r;
  if (discriminant < 0) return;
  const root = Math.sqrt(discriminant);
  check((-q + root) / (2 * p));
  check((-q - root) / (2 * p));
}

/**
 * @param segments - One positioned outline in baseline coordinates.
 * @returns Tight ink bounds, excluding controls outside the actual curves.
 */
export function measureDrawingWarpInk(segments: readonly Segment[]): DrawingWarpBox | undefined {
  let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
  let start: Point | undefined, move: Point | undefined;
  /** @param v - Horizontal coordinate. */
  function horizontal(v: number): void { x = Math.min(x, v); right = Math.max(right, v); }
  /** @param v - Vertical coordinate. */
  function vertical(v: number): void { y = Math.min(y, v); bottom = Math.max(bottom, v); }
  for (const s of segments) {
    if (s.kind === "close-path") { start = move; continue; }
    const end = s.point;
    if (s.kind === "move-to") move = end;
    else if (!start) return undefined;
    else if (s.kind === "bezier-curve-to") {
      if (!Number.isFinite(s.control1.x + s.control1.y + s.control2.x + s.control2.y)) return;
      extrema(start.x, s.control1.x, s.control2.x, end.x, horizontal);
      extrema(start.y, s.control1.y, s.control2.y, end.y, vertical);
    } else if (s.kind === "quadratic-curve-to") {
      if (!Number.isFinite(s.control.x + s.control.y)) return;
      extrema(start.x, (start.x + s.control.x * 2) / 3, (end.x + s.control.x * 2) / 3, end.x, horizontal);
      extrema(start.y, (start.y + s.control.y * 2) / 3, (end.y + s.control.y * 2) / 3, end.y, vertical);
    }
    start = end;
    horizontal(end.x);
    vertical(end.y);
  }
  return Number.isFinite(x + y + right + bottom) ? { x, y, width: right - x, height: bottom - y } : undefined;
}

/**
 * @param segments - Glyph contours.
 * @param scale - Conversion from outline to local units.
 * @param x - Baseline origin x.
 * @param y - Baseline origin y.
 * @returns Transformed contours without mutating cached data.
 */
export function positionDrawingWarpInk(segments: readonly Segment[], scale: number, x: number, y: number): Segment[] {
  /** @param p - Source point. @returns Local point. */
  const map = (p: Point) => ({ x: p.x * scale + x, y: p.y * scale + y });
  return segments.map(s => {
    switch (s.kind) {
      case "close-path": return s;
      case "bezier-curve-to": return { kind: s.kind, control1: map(s.control1), control2: map(s.control2), point: map(s.point) };
      case "quadratic-curve-to": return { kind: s.kind, control: map(s.control), point: map(s.point) };
      default: return { kind: s.kind, point: map(s.point) };
    }
  });
}

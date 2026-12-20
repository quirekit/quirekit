import { fitWarpBands, warpAlignment } from "./bands";
import type { DrawingGeometrySegment as Segment } from "../evaluation/types";
import { measureDrawingWarpInk } from "./bounds";
import { subdivideWarpInk } from "./subdivide";
import type { DrawingWarpGeometry, DrawingWarpInkGlyph, DrawingWarpInkRequest, DrawingWarpInkSource } from "./types";

/**
 * Keep the fallback decision atomic when a host cannot draw a particular
 * cluster, including unavailable canvas readback or an unsupported font.
 * @param source - Local font service.
 * @param request - One measured cluster.
 * @returns Empty advance, bounded contour, or undefined for the whole-body fallback.
 */
export function readDrawingWarpInk(source: DrawingWarpInkSource, request: DrawingWarpInkRequest): readonly Segment[] | undefined {
  if (!request.text.trim()) return [];
  if (!(request.size > 0 && Number.isFinite(request.size + request.width)) || request.text.length > 64) return;
  try {
    const segments = source(request);
    return segments?.length && segments.length <= 8192 ? segments : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Projects complete lines of glyphs. X is shared across the original block,
 * while each boundary pair measures only its own rows vertically.
 * @param geometry - One measured envelope.
 * @param glyphs - Positioned contours and space advances in the source block.
 * @returns Projected paths in input order, or undefined to preserve ordinary paint for the block.
 */
export function projectDrawingWarpGlyphs(geometry: DrawingWarpGeometry, glyphs: readonly DrawingWarpInkGlyph[]): Segment[][] | undefined {
  if (geometry.kind !== "envelope" || !glyphs.length || glyphs.length > 2048) return undefined;
  const rows = new Map<number, number[]>();
  const limit = 160000;
  let left = Infinity, right = -Infinity, budget = limit;
  const boxes = [];
  const spans = new Map<number, { left: number; right: number }>();
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i]!;
    budget -= g.segments.length;
    if (budget < 0 || !Number.isFinite(g.width + g.x + g.y)) return undefined;
    if (!rows.has(g.line)) rows.set(g.line, []);
    rows.get(g.line)!.push(i);
    const box = measureDrawingWarpInk(g.segments);
    if (!box && g.segments.length) return undefined;
    boxes.push(box);
    const x = g.x + (box?.x ?? 0);
    const span = spans.get(g.line) ?? { left: Infinity, right: -Infinity };
    span.left = Math.min(span.left, x);
    span.right = Math.max(span.right, x + (box?.width ?? g.width));
    spans.set(g.line, span);
    left = Math.min(left, span.left);
    right = Math.max(right, span.right);
  }
  if (!(right > left)) return undefined;
  const lines = [...rows.keys()].sort((a, b) => a - b);
  const result: Segment[][] = glyphs.map(() => []);
  let remaining = limit;
  const groups = fitWarpBands(geometry, lines.map(line => spans.get(line)!));
  for (const [band, { first, end, left: start, right: stop, width }] of groups.entries()) {
    const align = glyphs[rows.get(lines[first]!)![0]!]!.align;
    const before = warpAlignment(align, right - left - (stop - start), start - left);
    const origin = start - (width - (stop - start)) * before;
    let top = Infinity, bottom = -Infinity;
    const members: number[] = [];
    for (let next = first; next < end; next++) {
      for (const i of rows.get(lines[next]!)!) {
        const box = boxes[i];
        if (!box) continue;
        const y = glyphs[i]!.y + box.y;
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + box.height);
        members.push(i);
      }
    }
    if (members.length && !(bottom > top && width > 0)) return undefined;
    for (const i of members) {
      const glyph = glyphs[i]!;
      const projected = subdivideWarpInk(geometry, band, {
        x: origin - glyph.x, y: top - glyph.y, width, height: bottom - top
      }, glyph.segments, remaining);
      if (!projected) return undefined;
      result[i] = projected;
      remaining -= projected.length;
    }
  }
  return result;
}

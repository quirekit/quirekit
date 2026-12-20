import { fitWarpBands, warpAlignment } from "./bands";
import { resolveDrawingArc } from "../evaluation/arcs";
import { drawingAngleUnit } from "../evaluation/formulas";
import { resolveDrawingTextWarp } from "./geometry";
import { measureWarpPath } from "./measure";
import { projectDrawingWarpPoint } from "./projection";
import type { DrawingWarpBox, DrawingWarpGeometry, DrawingWarpGlyph, DrawingWarpPath, DrawingWarpPlacement, DrawingWarpShape } from "./types";

const baseline = 0.8;
const empty = { x: 0, y: 0, a: 0, b: 0, c: 0, d: 0, shear: false, angle: 0, scaleX: 0, scaleY: 0 };

/**
 * @param shape - Named preset or caller-supplied curve.
 * @param width - Frame width.
 * @param height - Frame height.
 * @returns Distance samplers within the frame.
 */
function geometryFor(shape: DrawingWarpShape, width: number, height: number): DrawingWarpGeometry {
  if (shape.source) return resolveDrawingTextWarp(shape.source, width, height, shape.sampling)!;
  // Retain the public custom-curve inputs independently of the standard preset table.
  if (shape.kind === "envelope") {
    return { kind: "envelope", paths: [shape.top, shape.bottom].map(edge => ({
      length: width, segments: [], at: u => ({ x: width * u, y: height * edge(u) })
    })) };
  }
  const rx = width / 2, ry = height / 2;
  const theta = Math.atan2(rx * Math.sin(shape.start), ry * Math.cos(shape.start));
  const point = { x: rx * (1 + Math.cos(theta)), y: ry * (1 + Math.sin(theta)) };
  const arc = resolveDrawingArc(point, rx, ry, shape.start / drawingAngleUnit, shape.sweep / drawingAngleUnit);
  return { kind: "path", paths: [measureWarpPath([{ kind: "move-to", point }, ...arc], 0.025)] };
}

/**
 * @param path - Baseline in local coordinates.
 * @param origin - Frame in page or slide coordinates.
 * @param center - Advance to the glyph center.
 * @param width - Unwarped line advance.
 * @param align - Placement of the line on the track.
 * @returns Tangent-aligned placement.
 */
function onBaseline(path: DrawingWarpPath, origin: DrawingWarpBox, center: number, width: number,
  align: DrawingWarpGlyph["align"]): DrawingWarpPlacement {
  if (path.length <= 0) return empty;
  const scaleX = Math.min(1, path.length * 0.98 / width);
  // Alignment follows the authored topology even if a producer omitted the final sample.
  const start = path.at(0), last = path.segments.at(-1);
  const end = last && last.kind !== "close-path" ? last.point : path.at(1);
  const closed = Math.hypot(start.x - end.x, start.y - end.y) < path.length * 1e-5;
  const alignment = align ?? (closed ? "start" : "center");
  const inset = (path.length - width * scaleX) * (alignment === "start" ? 0 : alignment === "end" ? 1 : 0.5);
  const u = (inset + center * scaleX) / path.length;
  const p = path.at(u), before = path.at(u - 0.002), after = path.at(u + 0.002);
  const angle = Math.atan2(after.y - before.y, after.x - before.x);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return { x: origin.x + p.x, y: origin.y + p.y, a: scaleX * cos, b: scaleX * sin, c: -sin, d: cos,
    angle, shear: false, scaleX, scaleY: 1 };
}

/**
 * Computes both columns of the local projection so tilted verticals and mirrored
 * ring backs survive even when the consumer can only transform a complete cluster.
 * @param geometry - Paired boundary geometry.
 * @param band - Pair index.
 * @param area - Host frame.
 * @param u - Fractional advance.
 * @param v - Fractional baseline height.
 * @param midline - Fractional height halfway through this row.
 * @param width - Natural line advance.
 * @param height - Natural band height.
 * @returns An affine approximation around the baseline center.
 */
function inBand(geometry: DrawingWarpGeometry, band: number, area: DrawingWarpBox, u: number, v: number, midline: number,
  width: number, height: number): DrawingWarpPlacement {
  const left = Math.max(0, u - 0.01), right = Math.min(1, u + 0.01);
  const p = projectDrawingWarpPoint(geometry, band, u, v);
  // A single matrix cannot match both edges of a taper. Its midline
  // tangent minimizes their combined squared error across this row.
  const before = projectDrawingWarpPoint(geometry, band, left, midline);
  const after = projectDrawingWarpPoint(geometry, band, right, midline);
  const top = geometry.paths[2 * band]!.at(u), bottom = geometry.paths[2 * band + 1]!.at(u);
  const a = (after.x - before.x) / ((right - left) * width), b = (after.y - before.y) / ((right - left) * width);
  const c = (bottom.x - top.x) / height, d = (bottom.y - top.y) / height;
  const angle = Math.atan2(a < 0 ? -b : b, Math.abs(a));
  return { x: area.x + p.x, y: area.y + p.y, a, b, c, d, angle, shear: true, scaleX: a, scaleY: d };
}

/**
 * Shares path evaluation per band and retains source order for the host's style and glyph mapping.
 * @param glyphs - Clusters in visual order within each line.
 * @param area - Text area after host-specific margins.
 * @param shape - Resolved baseline or envelope.
 * @param insetEm - Extra baseline inset in em units for a host anchored at glyph tops.
 * @returns One transform per input cluster in the same order.
 */
export function placeDrawingWarpGlyphs(glyphs: readonly DrawingWarpGlyph[], area: DrawingWarpBox, shape: DrawingWarpShape,
  insetEm = 0): DrawingWarpPlacement[] {
  const result = Array<DrawingWarpPlacement>(glyphs.length).fill(empty);
  if (!glyphs.length || !(area.width > 0 && area.height > 0 && Number.isFinite(area.width + area.height))) return result;
  const byLine = new Map<number, number[]>();
  glyphs.forEach((g, i) => {
    if (!byLine.has(g.line)) byLine.set(g.line, []);
    byLine.get(g.line)!.push(i);
  });
  const lines = [...byLine.keys()].sort((a, b) => a - b).map(key => byLine.get(key)!);
  const geometry = geometryFor(shape, area.width, area.height);
  const bands = geometry.kind === "path" ? geometry.paths.length : geometry.paths.length / 2;
  const groups = geometry.kind === "envelope" && bands > 1 ? fitWarpBands(geometry, lines.map(indices =>
    ({ left: 0, right: indices.reduce((sum, i) => sum + glyphs[i]!.width + (glyphs[i]!.spacingBefore ?? 0), 0) }))) : undefined;
  let next = 0;
  for (let band = 0; band < bands && next < lines.length; band++) {
    const count = Math.ceil((lines.length - next) / (bands - band));
    let inset = 0;
    for (let line = 0; line < count; line++) {
      const indices = lines[next++]!;
      let width = 0, size = 1;
      let ascent = -Infinity, descent = -Infinity, measured = true;
      for (const i of indices) {
        const glyph = glyphs[i]!;
        width += glyph.width + (glyph.spacingBefore ?? 0);
        size = Math.max(size, glyph.size);
        if (glyph.inkAscent === undefined || glyph.inkDescent === undefined) measured = false;
        else if (glyph.inkAscent !== 0 || glyph.inkDescent !== 0) {
          ascent = Math.max(ascent, glyph.inkAscent);
          descent = Math.max(descent, glyph.inkDescent);
        }
      }
      if (!(width > 0 && Number.isFinite(width + size))) continue;
      // Use one ink box for the whole line. Mixing estimated and actual
      // bounds per glyph would make capitals jump relative to descenders.
      const ink = measured && Number.isFinite(ascent + descent) && ascent + descent > 0;
      const rowHeight = ink ? ascent + descent : size;
      const v = (line + (ink ? ascent / rowHeight : baseline)) / count;
      const align = glyphs[indices[0]!]!.align;
      // Later lines on a single track nest inwards. The source geometry is
      // re-evaluated at that extent to retain polar angles on eccentric ellipses.
      const offset = geometry.kind === "path" ? Math.min(inset + size * insetEm, 0.49 * Math.min(area.width, area.height)) : 0;
      const frame = offset === 0 ? area : { x: area.x + offset, y: area.y + offset, width: area.width - 2 * offset, height: area.height - 2 * offset };
      const nested = shape.sampling?.omitLast ? { ...shape, sampling: { ...shape.sampling, omitLast: [] } } : shape;
      const local = offset === 0 ? geometry : geometryFor(nested, frame.width, frame.height);
      const span = groups?.[band]?.width || width;
      const start = (span - width) * warpAlignment(align, 0, 0);
      let advance = 0;
      for (const i of indices) {
        advance += glyphs[i]!.spacingBefore ?? 0;
        const center = advance + glyphs[i]!.width / 2;
        result[i] = local.kind === "path" ? onBaseline(local.paths[band]!, frame, center + (glyphs[i]!.trackOffset ?? 0), width, align)
          : inBand(local, band, area, (start + center) / span, v, (line + 0.5) / count, span, rowHeight * count);
        advance += glyphs[i]!.width;
      }
      inset += size * 1.2;
    }
  }
  return result;
}

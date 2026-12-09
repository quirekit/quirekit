import type { QuireRect } from "@quirekit/renderer";
import type { QuirePlacedWarpGlyph, QuireTextWarpShape, QuireWarpGlyph } from "./types";

/** Baseline position in a line band, from its top, as a fraction of the band. */
const baseline = 0.8;
/** Line height as a multiple of the font size. */
const lineHeight = 1.2;

/**
 * Places every glyph of the straight lines on a warp shape inside the text area.
 *
 * @param glyphs - Glyphs in line and reading order.
 * @param area - Text area in document coordinates.
 * @param shape - How the warp bends lines.
 * @returns One placement per glyph, in input order.
 */
export function placeQuireWarpGlyphs(
  glyphs: readonly QuireWarpGlyph[],
  area: QuireRect,
  shape: QuireTextWarpShape
): readonly QuirePlacedWarpGlyph[] {
  const lines = new Map<number, QuireWarpGlyph[]>();
  for (const glyph of glyphs) lines.set(glyph.line, [...(lines.get(glyph.line) ?? []), glyph]);
  const order = [...lines.keys()].sort((a, b) => a - b);
  const placed = new Map<QuireWarpGlyph, QuirePlacedWarpGlyph>();
  let inset = 0;
  order.forEach((key, index) => {
    const line = lines.get(key)!;
    const total = line.reduce((sum, glyph) => sum + glyph.width, 0);
    const size = Math.max(1, ...line.map((glyph) => glyph.size));
    if (total <= 0) return;
    const results = shape.kind === "path"
      ? alongPath(line, total, size, inset, area, shape)
      : alongEnvelope(line, total, size, index, order.length, area, shape);
    inset += size * lineHeight;
    line.forEach((glyph, at) => placed.set(glyph, results[at]!));
  });
  return glyphs.map((glyph) => placed.get(glyph) ?? { x: 0, y: 0, angle: 0, shear: false, scaleX: 0, scaleY: 0 });
}

/**
 * Stretches a line across the area between two curves; each glyph's em takes its band's local height and slope.
 *
 * @param line - Glyphs of one line.
 * @param total - Straight line width.
 * @param size - Largest font size of the line.
 * @param index - Line index.
 * @param count - Number of lines.
 * @param area - Text area.
 * @param shape - Envelope.
 * @returns Placements in line order.
 */
function alongEnvelope(
  line: readonly QuireWarpGlyph[], total: number, size: number, index: number, count: number,
  area: QuireRect, shape: Extract<QuireTextWarpShape, { kind: "envelope" }>
): QuirePlacedWarpGlyph[] {
  const at = (u: number, v: number) => ({ x: area.x + u * area.width,
    y: area.y + (shape.top(u) + v * (shape.bottom(u) - shape.top(u))) * area.height });
  let advance = 0;
  return line.map((glyph) => {
    const u = (advance + glyph.width / 2) / total;
    advance += glyph.width;
    const base = at(u, (index + baseline) / count);
    const before = at(Math.max(0, u - 0.01), (index + 0.5) / count);
    const after = at(Math.min(1, u + 0.01), (index + 0.5) / count);
    const band = (shape.bottom(u) - shape.top(u)) * area.height / count;
    return { x: base.x, y: base.y, angle: Math.atan2(after.y - before.y, after.x - before.x), shear: true,
      scaleX: area.width / total, scaleY: band / size };
  });
}

/**
 * Lays a line along an ellipse inscribed in the area, glyph tops on the curve; later lines nest inwards and
 * text longer than its arc is narrowed to fit.
 *
 * @param line - Glyphs of one line.
 * @param total - Straight line width.
 * @param size - Largest font size of the line.
 * @param inset - Distance of this line's outer edge from the area edge.
 * @param area - Text area.
 * @param shape - Path.
 * @returns Placements in line order.
 */
function alongPath(
  line: readonly QuireWarpGlyph[], total: number, size: number, inset: number,
  area: QuireRect, shape: Extract<QuireTextWarpShape, { kind: "path" }>
): QuirePlacedWarpGlyph[] {
  const cx = area.x + area.width / 2;
  const cy = area.y + area.height / 2;
  const rx = Math.max(1, area.width / 2 - inset - size * baseline);
  const ry = Math.max(1, area.height / 2 - inset - size * baseline);
  const { start, sweep } = shape;
  const steps = 360;
  const lengths = [0];
  for (let step = 1; step <= steps; step += 1) {
    const a0 = start + sweep * (step - 1) / steps;
    const a1 = start + sweep * step / steps;
    lengths.push(lengths[step - 1]! + Math.hypot(rx * (Math.cos(a1) - Math.cos(a0)), ry * (Math.sin(a1) - Math.sin(a0))));
  }
  const arc = lengths[steps]!;
  const squeeze = total > arc * 0.98 ? arc * 0.98 / total : 1;
  let distance = Math.abs(sweep) >= 2 * Math.PI - 0.01 ? 0 : (arc - total * squeeze) / 2;
  return line.map((glyph) => {
    const middle = distance + glyph.width * squeeze / 2;
    distance += glyph.width * squeeze;
    let step = lengths.findIndex((length) => length >= middle);
    if (step < 0) step = steps;
    const angle = start + sweep * step / steps;
    const direction = Math.sign(sweep);
    return { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle),
      angle: Math.atan2(ry * Math.cos(angle) * direction, -rx * Math.sin(angle) * direction),
      shear: false, scaleX: squeeze, scaleY: 1 };
  });
}

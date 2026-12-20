import type { CustomGeometry, ReadGradientFill } from '@quirekit/office-kit-pptx';
import type { TextBlockBounds } from '../text-layout.ts';

type Point = readonly [number, number];
type Side = { points: Point[]; from: Point; to: Point };

/**
 * @param geometry - Evaluated native geometry with its own path coordinates.
 * @param width - Shape width in EMU when the path omits its own width.
 * @param height - Shape height in EMU when the path omits its own height.
 * @returns A single closed outline in shape-relative coordinates, or no approximation.
 */
export function polygonOutline(geometry: CustomGeometry | null, width: number, height: number) {
  if (geometry?.paths.length !== 1) return;
  const path = geometry.paths[0]!;
  const commands = path.commands;
  // Bound both the convexity check and the number of paint servers per shape.
  if (commands.length > 65 || commands.at(-1)?.kind !== 'close') return;
  const points: Point[] = [];
  for (const cmd of commands.slice(0, -1)) {
    if (cmd.kind !== 'moveTo' && cmd.kind !== 'lnTo') return;
    if ((cmd.kind === 'moveTo') !== (points.length === 0)) return;
    const x = cmd.pt.x / (path.w ?? width), y = cmd.pt.y / (path.h ?? height);
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;
    points.push([x, y]);
  }
  return points.length >= 3 ? points : undefined;
}

/**
 * @param outline - Normalized polygon corners.
 * @param focus - Point at stop zero.
 * @returns Edge-aligned gradients for a convex shape containing the focus.
 */
function polygonSides(outline: Point[], focus: Point) {
  const sides: Side[] = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]!, b = outline[(i + 1) % outline.length]!;
    const nx = a[1] - b[1], ny = b[0] - a[0], norm = nx * nx + ny * ny;
    if (norm < 1e-12) continue;
    // All vertices and the focus must lie in the same half-plane of every edge.
    const distance = (focus[0] - a[0]) * nx + (focus[1] - a[1]) * ny;
    if (Math.abs(distance) < 1e-10) continue;
    for (const [x, y] of outline) {
      if (((x - a[0]) * nx + (y - a[1]) * ny) * Math.sign(distance) < -1e-10) return;
    }
    const to: Point = [focus[0] - nx * distance / norm, focus[1] - ny * distance / norm];
    sides.push({ points: [focus, a, b], from: focus, to });
  }
  return sides.length ? sides : undefined;
}

/**
 * @param id - Unique SVG paint identifier.
 * @param grad - Native path, insets and optional tile.
 * @param stops - Ordered SVG color stops, including alpha.
 * @param firstPaint - SVG fill properties for a nonzero focus rectangle.
 * @param frame - Bounds in the surrounding SVG coordinate space.
 * @param rotation - Unit-box transform for gradients that do not rotate with the shape.
 * @param opacity - Shared stop alpha for the assembled pattern, if uniform.
 * @param outline - Evaluated outline for a shape-following gradient.
 * @returns Pattern definitions, or undefined to use the radial fallback.
 */
export function pathPattern(
  id: string, grad: ReadGradientFill, stops: string, firstPaint: string,
  frame: TextBlockBounds | undefined, rotation: string, opacity: number | undefined, outline?: Point[],
) {
  const focus = grad.focus ?? { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 };
  const l = grad.tileRect?.left ?? 0, t = grad.tileRect?.top ?? 0;
  const r = 1 - (grad.tileRect?.right ?? 0), b = 1 - (grad.tileRect?.bottom ?? 0);
  const fl = focus.left, ft = focus.top, fr = 1 - focus.right, fb = 1 - focus.bottom;
  if (!(l <= fl && fl <= fr && fr <= r && t <= ft && ft <= fb && fb <= b && l < r && t < b)) return;

  let sides: Side[] | undefined;
  let center = '';
  if (grad.path === 'shape') {
    if (!outline || Math.abs(fl - fr) > 1e-9 || Math.abs(ft - fb) > 1e-9 || l !== 0 || t !== 0 || r !== 1 || b !== 1) return;
    sides = polygonSides(outline, [fl, ft]);
    if (!sides) return;
  } else {
    // Each trapezoid starts at the focus rectangle and ends on a parallel edge.
    sides = [
      { points: [[l, t], [r, t], [fr, ft], [fl, ft]], from: [l, ft], to: [l, t] },
      { points: [[r, t], [r, b], [fr, fb], [fr, ft]], from: [fr, t], to: [r, t] },
      { points: [[r, b], [l, b], [fl, fb], [fr, fb]], from: [l, fb], to: [l, b] },
      { points: [[l, b], [l, t], [fl, ft], [fl, fb]], from: [fl, t], to: [l, t] },
    ];
    if (fr > fl && fb > ft) {
      center = `<rect x="${fl}" y="${ft}" width="${fr - fl}" height="${fb - ft}" ${firstPaint}/>`;
    }
  }
  // Some native rasterizers antialias even crispEdges. Overlap by one
  // device-independent pixel, applying a uniform alpha after assembly so
  // overlaps never double the opacity. Preserve variable stop alphas as-is.
  const width = frame && opacity !== undefined ? Math.min(0.025, 1.8 / Math.min(frame.w, frame.h)) : 0;
  const alpha = opacity !== undefined && opacity < 1 ? ` opacity="${opacity}"` : '';
  let gradients = '', polygons = '';
  for (const [i, { points, from, to }] of sides.entries()) {
    if (from[0] === to[0] && from[1] === to[1]) continue;
    const key = `${id}-side-${i}`;
    gradients += `<linearGradient id="${key}" gradientUnits="userSpaceOnUse" x1="${from[0]}" y1="${from[1]}" x2="${to[0]}" y2="${to[1]}">${stops}</linearGradient>`;
    const seam = width ? ` stroke="url(#${key})" stroke-width="${width}" stroke-linejoin="round"` : '';
    polygons += `<polygon points="${points.join(' ')}" fill="url(#${key})"${seam}/>`;
  }

  // A unit pattern with implicit object bounds is rasterized as one texel by
  // some SVG consumers. Map the tile explicitly before sampling its contents.
  const units = frame ? 'userSpaceOnUse' : 'objectBoundingBox';
  const space = frame ? `matrix(${frame.w} 0 0 ${frame.h} ${frame.x} ${frame.y})` : '';
  const offset = l || t ? `translate(${l} ${t})` : '';
  const matrix = [space, rotation, offset].filter(Boolean).join(' ');
  const transform = matrix ? ` patternTransform="${matrix}"` : '';
  // Adjacent transparent polygons meet continuously. Disable antialiasing on
  // those shared edges only, leaving the shape's outer clip untouched.
  return `<defs>${gradients}<pattern id="${id}" patternUnits="${units}" patternContentUnits="${units}" x="0" y="0" width="${r - l}" height="${b - t}"${transform}><g${alpha} shape-rendering="crispEdges" transform="translate(${-l} ${-t})">${polygons}${center}</g></pattern></defs>`;
}

/**
 * @param start - First resolved RGB color.
 * @param end - Last resolved RGB color.
 * @returns Preview-only ramp for an opaque pair, or no override for other paints.
 */
export function pathRamp(start: string, end: string) {
  if (![start, end].every(color => /^#[a-fA-F0-9]{6}$/u.test(color))) return;
  // Approximate the smooth two-color ramp measured in desktop exports.
  // Source colors, positions and all explicit multi-stop ramps stay intact.
  const rgb = [start, end].map(color =>
    [1, 3, 5].map(i => (Number.parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2));
  let stops = '';
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, weight = (1 - Math.cos(t * Math.PI)) / 2;
    const hex = rgb[0]!.map((value, channel) => {
      const mixed = value * (1 - weight) + rgb[1]![channel]! * weight;
      return Math.round(255 * mixed ** (1 / 2.2)).toString(16).padStart(2, '0');
    }).join('');
    stops += `<stop offset="${t}" stop-color="#${hex.toUpperCase()}"/>`;
  }
  return stops;
}

/**
 * @param bounds - Shape or text box in CSS pixels.
 * @param tile - Optional DrawingML tile insets, relative to that box.
 * @param rotation - Correction in the normalized frame for a stationary fill.
 * @returns SVG attributes for a physical circle reaching all four tile corners.
 */
export function circlePaint(bounds: TextBlockBounds, tile: ReadGradientFill['tileRect'], rotation: string) {
  const { x, y, w, h } = bounds;
  const l = tile?.left ?? 0, t = tile?.top ?? 0, r = 1 - (tile?.right ?? 0), b = 1 - (tile?.bottom ?? 0);
  if (!(w > 0 && h > 0 && r > l && b > t)) return;
  const cx = (l + r) * w / 2, cy = (t + b) * h / 2;
  const radius = Math.hypot((r - l) * w, (b - t) * h) / 2;
  const correct = rotation ? ` scale(${w} ${h}) ${rotation} scale(${1 / w} ${1 / h})` : '';
  return `gradientUnits="userSpaceOnUse" gradientTransform="translate(${x} ${y})${correct}" cx="${cx}" cy="${cy}" r="${radius}"`;
}

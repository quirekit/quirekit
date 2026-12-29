import type { ResolvedDrawingPath } from "../evaluation/types";
import type { DrawingAppearance, DrawingGradient, DrawingStroke } from "../model/types";
import { resolveOutlineGradientFacets, resolveRectGradientFacets } from "./facets";
import { readDrawingOutline } from "./outline";
import { readDrawingPatternRows } from "./patterns";
import type { DrawingGradientPlacement, DrawingPaintEffects, DrawingPaintPoint, DrawingPaintRect, DrawingPaintTransform, DrawingResolvedGradient, DrawingStrokeLine } from "./types";

/** Frame neither turned nor mirrored. */
const upright: DrawingPaintTransform = { rotation: 0, flipHorizontal: false, flipVertical: false };
/** Share of the frame a pieced gradient goes on past it, so that antialiased edges have color beneath them. */
const edgeReach = 0.05;

/** Lines of each compound style from the outside in, in multiples of the stroke width. */
const compoundLines: Readonly<Record<NonNullable<DrawingStroke["compound"]>, readonly DrawingStrokeLine[] | undefined>> = {
  sng: undefined,
  dbl: [{ offset: -1 / 3, width: 1 / 3 }, { offset: 1 / 3, width: 1 / 3 }],
  thickThin: [{ offset: -0.2, width: 0.6 }, { offset: 0.4, width: 0.2 }],
  thinThick: [{ offset: -0.4, width: 0.2 }, { offset: 0.2, width: 0.6 }],
  tri: [{ offset: -5 / 12, width: 1 / 6 }, { offset: 0, width: 1 / 3 }, { offset: 5 / 12, width: 1 / 6 }]
};

/**
 * Maps a frame-local point to paint coordinates: reflection first, then rotation about
 * the frame center, matching the persisted DrawingML transform.
 *
 * @param rect - Drawing frame in paint coordinates.
 * @param transform - Drawing rotation and reflection.
 * @param point - Point relative to the frame's top-left corner.
 * @returns Paint-coordinate point.
 */
export function projectDrawingFramePoint(rect: DrawingPaintRect, transform: DrawingPaintTransform,
  point: DrawingPaintPoint): DrawingPaintPoint {
  let x = point.x - rect.width / 2, y = point.y - rect.height / 2;
  if (transform.flipHorizontal) x = -x;
  if (transform.flipVertical) y = -y;
  const angle = transform.rotation * Math.PI / 180;
  return { x: rect.x + rect.width / 2 + x * Math.cos(angle) - y * Math.sin(angle), y: rect.y + rect.height / 2 + x * Math.sin(angle) + y * Math.cos(angle) };
}

/**
 * Applies canonical opacity to one CSS color token. Hexadecimal RGB becomes stable
 * rgba output; other CSS colors use color mixing.
 *
 * @param color - Color token or null for disabled paint.
 * @param opacity - Opacity from zero through one.
 * @returns CSS color.
 */
export function formatDrawingPaintColor(color: string | null, opacity: number): string {
  if (color === null) return "transparent";
  if (opacity === 1) return color;
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color)?.[1];
  if (hex === undefined) return `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)`;
  const full = hex.length === 3 ? [...hex].map(digit => digit + digit).join("") : hex;
  return `rgba(${[0, 2, 4].map(index => Number.parseInt(full.slice(index, index + 2), 16)).join(", ")}, ${opacity})`;
}

/**
 * Resolves gradient, pattern, compound-line and shadow paint for one drawing frame.
 *
 * @param appearance - Canonical drawing appearance.
 * @param transform - Drawing rotation and reflection.
 * @param rect - Drawing frame in paint coordinates.
 * @param path - Path to fill, whose outline a gradient of type `shape` follows.
 * @returns Paint effects in paint coordinates; empty for plain solid paint.
 */
export function resolveDrawingPaintEffects(appearance: DrawingAppearance, transform: DrawingPaintTransform,
  rect: DrawingPaintRect, path?: Pick<ResolvedDrawingPath, "width" | "height" | "segments">): DrawingPaintEffects {
  const { fill, stroke, shadow } = appearance;
  const pattern = fill.kind === "pattern" && fill.pattern ? readDrawingPatternRows(fill.pattern.preset) : undefined;
  const lines = stroke.kind === "solid" && stroke.compound ? compoundLines[stroke.compound] : undefined;
  // A mirrored path runs the other way round.
  const side = transform.flipHorizontal === transform.flipVertical ? stroke.width : -stroke.width;
  const direction = (shadow?.direction ?? 0) * Math.PI / 180;
  const outline = path && fill.kind === "gradient" && fill.gradient?.type === "shape"
    ? readDrawingOutline(path.segments)?.map(point => ({ x: point.x * rect.width / path.width, y: point.y * rect.height / path.height })) : undefined;
  return {
    ...(fill.kind === "gradient" && fill.gradient && fill.gradient.stops.length > 0
      ? { fillGradient: resolveDrawingGradient(fill.gradient, fill.opacity, { rect, transform, outline }) } : {}),
    ...(pattern && fill.pattern ? { fillPattern: { rows: pattern, cellSize: 1,
      foreground: formatDrawingPaintColor(fill.pattern.foreground, fill.opacity), background: formatDrawingPaintColor(fill.pattern.background, fill.opacity) } } : {}),
    ...(lines ? { strokeCompound: lines.map(line => ({ offset: line.offset * side, width: line.width * stroke.width })) } : {}),
    ...(shadow ? { shadow: { color: formatDrawingPaintColor(shadow.color, shadow.opacity), blur: shadow.blur,
      offsetX: shadow.distance * Math.cos(direction), offsetY: shadow.distance * Math.sin(direction) } } : {}),
    shadowOverflow: shadow ? shadow.distance + shadow.blur : 0
  };
}

/**
 * Places a gradient in the frame, then projects it with the shape when it rotates with it. A linear axis passes through
 * the frame center and reaches the farthest corners' perpendicular feet; a round gradient spreads from the focus center
 * to the farthest corner; the others are pieced together from straight ones. One of type `shape` follows the outline, or
 * is round when there is none or the focus does not see all of it.
 *
 * @param gradient - Canonical gradient.
 * @param opacity - Fill opacity multiplied into each stop.
 * @param placement - Frame, its transform and the outline.
 * @returns Gradient in paint coordinates.
 */
export function resolveDrawingGradient(gradient: DrawingGradient, opacity: number, placement: DrawingGradientPlacement): DrawingResolvedGradient {
  const { rect, transform = upright, outline, reach = edgeReach } = placement, { width, height } = rect, { focus } = gradient;
  const stops = gradient.stops.map(stop => ({ offset: stop.position, color: formatDrawingPaintColor(stop.color, stop.opacity * opacity) }));
  // An outline turns with its shape, and so does a gradient that follows it.
  const frame = gradient.rotateWithShape || gradient.type === "shape" ? transform : upright;
  const project = (point: DrawingPaintPoint) => projectDrawingFramePoint(rect, frame, point);
  if (gradient.type !== "linear") {
    const center = { x: (focus.left + 1 - focus.right) / 2 * width, y: (focus.top + 1 - focus.bottom) / 2 * height };
    const facets = gradient.type === "rect" ? resolveRectGradientFacets({ x: 0, y: 0, width, height }, focus, reach)
      : gradient.type === "shape" && outline ? resolveOutlineGradientFacets(outline, center, reach) : undefined;
    if (facets) return { kind: "faceted", facets: facets.map(facet => ({ points: facet.points.map(project), from: project(facet.from), to: project(facet.to) })), stops };
    const radius = Math.max(Math.hypot(center.x, center.y), Math.hypot(width - center.x, center.y),
      Math.hypot(center.x, height - center.y), Math.hypot(width - center.x, height - center.y));
    return { kind: "radial", center: project(center), radius, stops };
  }
  const angle = (gradient.angle - (gradient.rotateWithShape ? 0 : transform.rotation)) * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  // A scaled angle is laid out in the unit square, then stretched with the frame.
  const [dx, dy] = gradient.scaled
    ? [cos * (Math.abs(cos) + Math.abs(sin)) / 2 * width, sin * (Math.abs(cos) + Math.abs(sin)) / 2 * height]
    : [cos * (width * Math.abs(cos) + height * Math.abs(sin)) / 2, sin * (width * Math.abs(cos) + height * Math.abs(sin)) / 2];
  return { kind: "linear", from: project({ x: width / 2 - dx, y: height / 2 - dy }), to: project({ x: width / 2 + dx, y: height / 2 + dy }), stops };
}

import type { DrawingAppearance, DrawingGradient, DrawingStroke, DrawingTransform } from "../model/types";
import { readDrawingPatternRows } from "./patterns";
import type { DrawingPaintEffects, DrawingPaintPoint, DrawingPaintRect, DrawingResolvedGradient } from "./types";

/** Nested width fractions painted and cleared alternately for each compound line style. */
const compoundBands: Readonly<Record<NonNullable<DrawingStroke["compound"]>, readonly number[] | undefined>> = {
  sng: undefined, dbl: [1, 1 / 3], thickThin: [1, 1 / 3], thinThick: [1, 1 / 3], tri: [1, 2 / 3, 1 / 3]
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
export function projectDrawingFramePoint(rect: DrawingPaintRect, transform: Pick<DrawingTransform, "rotation" | "flipHorizontal" | "flipVertical">,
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
 * @returns Paint effects in paint coordinates; empty for plain solid paint.
 */
export function resolveDrawingPaintEffects(appearance: DrawingAppearance, transform: Pick<DrawingTransform, "rotation" | "flipHorizontal" | "flipVertical">,
  rect: DrawingPaintRect): DrawingPaintEffects {
  const { fill, stroke, shadow } = appearance;
  const pattern = fill.kind === "pattern" && fill.pattern ? readDrawingPatternRows(fill.pattern.preset) : undefined;
  const bands = stroke.kind === "solid" && stroke.compound ? compoundBands[stroke.compound] : undefined;
  const direction = (shadow?.direction ?? 0) * Math.PI / 180;
  return {
    ...(fill.kind === "gradient" && fill.gradient && fill.gradient.stops.length > 0
      ? { fillGradient: resolveGradient(fill.gradient, fill.opacity, rect, transform) } : {}),
    ...(pattern && fill.pattern ? { fillPattern: { rows: pattern, cellSize: 1,
      foreground: formatDrawingPaintColor(fill.pattern.foreground, fill.opacity), background: formatDrawingPaintColor(fill.pattern.background, fill.opacity) } } : {}),
    ...(bands ? { strokeCompound: bands.map(band => band * stroke.width) } : {}),
    ...(shadow ? { shadow: { color: formatDrawingPaintColor(shadow.color, shadow.opacity), blur: shadow.blur,
      offsetX: shadow.distance * Math.cos(direction), offsetY: shadow.distance * Math.sin(direction) } } : {}),
    shadowOverflow: shadow ? shadow.distance + shadow.blur : 0
  };
}

/**
 * Places a gradient in the frame, then projects it with the shape when it rotates with it.
 * A linear axis passes through the frame center and reaches the farthest corners'
 * perpendicular feet; a path gradient spreads from the focus center to the farthest corner.
 *
 * @param gradient - Canonical gradient.
 * @param opacity - Fill opacity multiplied into each stop.
 * @param rect - Drawing frame in paint coordinates.
 * @param transform - Drawing rotation and reflection.
 * @returns Gradient in paint coordinates.
 */
function resolveGradient(gradient: DrawingGradient, opacity: number, rect: DrawingPaintRect,
  transform: Pick<DrawingTransform, "rotation" | "flipHorizontal" | "flipVertical">): DrawingResolvedGradient {
  const stops = gradient.stops.map(stop => ({ offset: stop.position, color: formatDrawingPaintColor(stop.color, stop.opacity * opacity) }));
  const frame = gradient.rotateWithShape ? transform : { rotation: 0, flipHorizontal: false, flipVertical: false };
  const project = (point: DrawingPaintPoint) => projectDrawingFramePoint(rect, frame, point);
  const { width, height } = rect;
  if (gradient.type !== "linear") {
    const { left, top, right, bottom } = gradient.focus;
    const center = { x: (left + 1 - right) / 2 * width, y: (top + 1 - bottom) / 2 * height };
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

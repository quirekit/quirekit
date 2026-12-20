import type { QuireDisplayCommand, QuireDisplayCommandBase, QuirePathSegment } from "@quirekit/render-contract";
import type { QuireRect } from "../geometry";

/** Inputs for the play button drawn over a video poster. */
export interface QuirePlayBadgeOptions extends Omit<QuireDisplayCommandBase, "id"> {
  /** Prefix for the generated command ids. */
  readonly id: string;
  /** Poster box in display-list coordinates. */
  readonly rect: QuireRect;
}

/** Cubic control distance that approximates a quarter circle. */
const kappa = 0.5523;

/**
 * Paints a centered play button: a translucent dark disc with a white triangle.
 * The disc scales with the poster and is omitted on posters too small to hold it.
 * @param options - Poster box, id prefix and shared command fields.
 * @returns Commands in paint order, all within `options.rect`.
 */
export function createQuirePlayBadgeCommands(options: QuirePlayBadgeOptions): QuireDisplayCommand[] {
  const { id, rect, ...shared } = options;
  const radius = Math.min(34, Math.min(rect.width, rect.height) * 0.16);
  if (!(radius >= 9)) return [];
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const box = { x: cx - radius, y: cy - radius, width: radius * 2, height: radius * 2 };
  const disc = circleSegments(cx, cy, radius);
  // The triangle's centroid sits on the disc center, so it reads as optically centered.
  const half = radius * 0.42;
  const triangle: QuirePathSegment[] = [
    { kind: "move-to", point: { x: cx - half * 0.7, y: cy - half } },
    { kind: "line-to", point: { x: cx + half * 1.1, y: cy } },
    { kind: "line-to", point: { x: cx - half * 0.7, y: cy + half } },
    { kind: "close-path" }
  ];
  return [
    { ...shared, id: `${id}:play-disc`, kind: "path", rect: box, segments: disc, fillStyle: "rgba(17, 24, 39, 0.72)", strokeStyle: "rgba(255, 255, 255, 0.9)", lineWidth: Math.max(1, radius / 16) },
    { ...shared, id: `${id}:play-triangle`, kind: "path", rect: box, segments: triangle, fillStyle: "#FFFFFF" }
  ];
}

/**
 * @param cx - Center x.
 * @param cy - Center y.
 * @param r - Radius.
 * @returns Closed circle from four cubic quarter arcs.
 */
function circleSegments(cx: number, cy: number, r: number): QuirePathSegment[] {
  const k = r * kappa;
  return [
    { kind: "move-to", point: { x: cx + r, y: cy } },
    { kind: "bezier-curve-to", control1: { x: cx + r, y: cy + k }, control2: { x: cx + k, y: cy + r }, point: { x: cx, y: cy + r } },
    { kind: "bezier-curve-to", control1: { x: cx - k, y: cy + r }, control2: { x: cx - r, y: cy + k }, point: { x: cx - r, y: cy } },
    { kind: "bezier-curve-to", control1: { x: cx - r, y: cy - k }, control2: { x: cx - k, y: cy - r }, point: { x: cx, y: cy - r } },
    { kind: "bezier-curve-to", control1: { x: cx + k, y: cy - r }, control2: { x: cx + r, y: cy - k }, point: { x: cx + r, y: cy } },
    { kind: "close-path" }
  ];
}

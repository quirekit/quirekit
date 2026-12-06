import type { QuirePathSegment } from "@quirekit/renderer";

/** Cubic-circle approximation constant. */
const circleKappa = 0.5522847498307936;

/**
 * Creates a closed cubic approximation of a circle.
 *
 * @param centerX - Circle center x coordinate.
 * @param centerY - Circle center y coordinate.
 * @param radius - Circle radius.
 * @returns Closed circular path segment list.
 */
export function createCircleSegments(
  centerX: number,
  centerY: number,
  radius: number
): QuirePathSegment[] {
  const control = radius * circleKappa;
  return [
    { kind: "move-to", point: { x: centerX + radius, y: centerY } },
    {
      kind: "bezier-curve-to",
      control1: { x: centerX + radius, y: centerY + control },
      control2: { x: centerX + control, y: centerY + radius },
      point: { x: centerX, y: centerY + radius }
    },
    {
      kind: "bezier-curve-to",
      control1: { x: centerX - control, y: centerY + radius },
      control2: { x: centerX - radius, y: centerY + control },
      point: { x: centerX - radius, y: centerY }
    },
    {
      kind: "bezier-curve-to",
      control1: { x: centerX - radius, y: centerY - control },
      control2: { x: centerX - control, y: centerY - radius },
      point: { x: centerX, y: centerY - radius }
    },
    {
      kind: "bezier-curve-to",
      control1: { x: centerX + control, y: centerY - radius },
      control2: { x: centerX + radius, y: centerY - control },
      point: { x: centerX + radius, y: centerY }
    },
    { kind: "close-path" }
  ];
}


/**
 * Draws the ideographic-comma emphasis mark as one filled teardrop: a thin
 * tail at the upper left swelling into a round head at the lower right.
 *
 * @param x - Visual grapheme center in document coordinates.
 * @param top - Top edge of the mark box in document coordinates.
 * @param width - Mark box width.
 * @param height - Mark box height.
 * @returns Closed filled contour inside the mark box.
 */
export function createCommaSegments(x: number, top: number, width: number, height: number): QuirePathSegment[] {
  const at = (u: number, v: number) => ({ x: x + u * width, y: top + v * height });
  return [
    { kind: "move-to", point: at(-0.5, 0) },
    { kind: "bezier-curve-to", control1: at(-0.1, 0.1), control2: at(0.5, 0.42), point: at(0.5, 0.72) },
    { kind: "bezier-curve-to", control1: at(0.5, 0.98), control2: at(0.08, 1.04), point: at(-0.02, 0.78) },
    { kind: "bezier-curve-to", control1: at(-0.12, 0.52), control2: at(-0.3, 0.22), point: at(-0.5, 0) },
    { kind: "close-path" }
  ];
}

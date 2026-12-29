import type { DrawingGradientFocus } from "../model/types";
import type { DrawingGradientFacet, DrawingPaintPoint, DrawingPaintRect } from "./types";

/** Smallest length, as a share of the shape, told apart from zero. */
const epsilon = 1e-9;

/**
 * Splits a gradient whose bands are rectangles into straight gradients: one trapezoid between each side of the focus and
 * the side of the box it faces, and the focus itself in the first color.
 *
 * @param box - The box the last color reaches.
 * @param focus - Insets of the focus, as shares of the box.
 * @param reach - How far the pieces go on past the box, as a share of its size.
 * @returns Pieces that meet without overlapping.
 */
export function resolveRectGradientFacets(box: DrawingPaintRect, focus: DrawingGradientFocus, reach = 0): readonly DrawingGradientFacet[] {
  const { x: left, y: top, width, height } = box, right = left + width, bottom = top + height;
  const inner = [left + focus.left * width, top + focus.top * height, right - focus.right * width, bottom - focus.bottom * height] as const;
  // Insets of a focus off the box, or past each other, meet in the middle of what they leave.
  const [a, c] = order(clamp(inner[0], left, right), clamp(inner[2], left, right));
  const [b, d] = order(clamp(inner[1], top, bottom), clamp(inner[3], top, bottom));
  const corners = [[a, b, left, top, -1, -1], [c, b, right, top, 1, -1], [c, d, right, bottom, 1, 1], [a, d, left, bottom, -1, 1]] as const;
  const axes = [[{ x: a, y: b }, { x: a, y: top }], [{ x: c, y: b }, { x: right, y: b }],
    [{ x: c, y: d }, { x: c, y: bottom }], [{ x: a, y: d }, { x: left, y: d }]] as const;
  const sides = corners.map((start, index): DrawingGradientFacet => {
    const end = corners[(index + 1) % 4]!, [from, to] = axes[index]!;
    const points = [start, end].map(([x, y, outerX, outerY, signX, signY]) => [{ x, y }, { x: outerX, y: outerY },
      ...(reach > 0 ? [{ x: outerX + signX * reach * width, y: outerY + signY * reach * height }] : [])]);
    return { points: [...points[0]!, ...points[1]!.reverse()], from, to };
  }).filter(side => reach > 0 || !same(side));
  return c > a && d > b
    ? [...sides, { points: [{ x: a, y: b }, { x: c, y: b }, { x: c, y: d }, { x: a, y: d }], from: { x: a, y: b }, to: { x: a, y: b } }] : sides;
}

/**
 * Splits a gradient that follows an outline into straight gradients: one triangle from the focus to each side.
 *
 * @param outline - Corners of the closed outline, in order.
 * @param focus - Point painted in the first color.
 * @param reach - How far the pieces go on past the outline, as a share of the distance from the focus.
 * @returns Pieces that meet without overlapping, or undefined when the focus does not see the whole outline.
 */
export function resolveOutlineGradientFacets(outline: readonly DrawingPaintPoint[], focus: DrawingPaintPoint, reach = 0): readonly DrawingGradientFacet[] | undefined {
  const facets: DrawingGradientFacet[] = [];
  let turn = 0;
  for (const [index, start] of outline.entries()) {
    const end = outline[(index + 1) % outline.length]!, normal = { x: start.y - end.y, y: end.x - start.x };
    const square = normal.x * normal.x + normal.y * normal.y;
    if (square < epsilon * epsilon) continue;
    const distance = (focus.x - start.x) * normal.x + (focus.y - start.y) * normal.y;
    if (Math.abs(distance) < epsilon * square) continue;
    if (turn !== 0 && Math.sign(distance) !== turn) return undefined;
    turn = Math.sign(distance);
    const past = (point: DrawingPaintPoint) => ({ x: point.x + (point.x - focus.x) * reach, y: point.y + (point.y - focus.y) * reach });
    facets.push({ points: [focus, past(start), past(end)], from: focus,
      to: { x: focus.x - normal.x * distance / square, y: focus.y - normal.y * distance / square } });
  }
  return facets.length < 3 ? undefined : facets;
}

/** @param facet - Piece. @returns Whether it has one color, since its axis has no length. */
function same(facet: DrawingGradientFacet): boolean {
  return Math.abs(facet.from.x - facet.to.x) < epsilon && Math.abs(facet.from.y - facet.to.y) < epsilon;
}

/** @param value - Number. @param low - Lower bound. @param high - Upper bound. @returns The number within the bounds. */
function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** @param start - First edge. @param end - Second edge. @returns Both, or their middle twice when they are past each other. */
function order(start: number, end: number): readonly [number, number] {
  return start <= end ? [start, end] : [(start + end) / 2, (start + end) / 2];
}

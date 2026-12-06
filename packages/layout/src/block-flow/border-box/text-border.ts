import type { QuireRect } from "@quirekit/renderer";
import { resolveQuireTextFragmentRunRect } from "../../text/run-geometry";
import type { QuireTextFragment } from "../../text";
import { resolveQuireBorderBoxStrokes } from "./strokes";
import type { QuireBorderBoxEdge, QuireBorderBoxStroke } from "./types";

/** Horizontal tolerance, in CSS pixels, for fragments that touch on one line. */
const touching = 0.5;

/**
 * Resolves the character-border strokes one text fragment paints. Fragments that touch on one line and carry an equal
 * border form one box: the box spans the tallest run of the group, and only its first and last fragments paint the
 * vertical sides, so mixed-font runs share continuous top and bottom lines.
 *
 * @param fragments - Fragments of one layout node, in line order.
 * @param index - Fragment to paint.
 * @returns Strokes of the fragment's share of its box; empty without a border.
 */
export function resolveQuireTextBorderStrokes(fragments: readonly QuireTextFragment[], index: number): QuireBorderBoxStroke[] {
  const fragment = fragments[index]!;
  const edge = fragment.textBorder;
  if (edge === undefined || fragment.rect.width <= 0) return [];
  // Group phase: walk outwards while neighbours continue the same box on the same line.
  let first = index;
  while (first > 0 && continuesBox(fragments[first - 1]!, fragments[first]!)) first -= 1;
  let last = index;
  while (last < fragments.length - 1 && continuesBox(fragments[last]!, fragments[last + 1]!)) last += 1;
  let top = Infinity;
  let bottom = -Infinity;
  for (let at = first; at <= last; at += 1) {
    const rect = resolveQuireTextFragmentRunRect(fragments[at]!);
    top = Math.min(top, rect.y);
    bottom = Math.max(bottom, rect.y + rect.height);
  }
  const rect: QuireRect = { x: fragment.rect.x, y: top, width: fragment.rect.width, height: bottom - top };
  return resolveQuireBorderBoxStrokes({ top: edge, bottom: edge, ...(index === first ? { left: edge } : {}),
    ...(index === last ? { right: edge } : {}) }, rect);
}

/**
 * @param left - Earlier fragment. @param right - Following fragment.
 * @returns Whether both sit side by side on one line with an equal border.
 */
function continuesBox(left: QuireTextFragment, right: QuireTextFragment): boolean {
  return left.textBorder !== undefined && right.textBorder !== undefined && left.baseline === right.baseline
    && Math.abs(left.rect.x + left.rect.width - right.rect.x) <= touching
    && encodeQuireBorderBoxEdge(left.textBorder) === encodeQuireBorderBoxEdge(right.textBorder);
}

/**
 * @param edge - Border, if any.
 * @returns A string equal for borders that paint identically, for cache signatures; empty without a border.
 */
export function encodeQuireBorderBoxEdge(edge: QuireBorderBoxEdge | undefined): string {
  return edge === undefined ? "" : `${edge.style}|${edge.lineWidth}|${edge.space}|${edge.strokeStyle ?? ""}`;
}

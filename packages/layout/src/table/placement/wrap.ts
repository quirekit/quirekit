import type { QuireRect } from "@quirekit/renderer";
import type { QuireTableFloatingPlacement } from "../types";
import { resolveQuireTableFloatingPosition } from "./floating";
import type { QuireTableFloatingExclusion, QuireTableFloatingFrame, QuireTableFloatingPosition } from "./types";

/** Side gap below which text does not run beside a floating table (6.35 mm). */
const floatingTableMinimumSideGap = 24;

/**
 * Places a floating table on the page holding its flow anchor.
 *
 * @param placement - Canonical floating placement.
 * @param flowRect - Table box in source-flow coordinates.
 * @param tableRect - Measured visual table rectangle in source-flow coordinates.
 * @param frame - Page references and translation of the holding page.
 * @returns Page-space table origin.
 */
export function resolveQuireTableFloatingFramePosition(placement: QuireTableFloatingPlacement, flowRect: QuireRect,
  tableRect: QuireRect, frame: QuireTableFloatingFrame): QuireTableFloatingPosition {
  // An upright table is painted moved onto the page, so its logical rectangle stays clear of the
  // body's lines, past the body end at the height of its turned box.
  if (placement.upright === true) return { x: frame.bodyRect.x + frame.bodyRect.width, y: flowRect.y + frame.dy };
  return resolveQuireTableFloatingPosition({ placement, pageRect: frame.pageRect, marginRect: frame.marginRect,
    textRect: { x: flowRect.x + frame.dx, y: flowRect.y + frame.dy, width: frame.bodyRect.width, height: 0 },
    tableRect, indent: Math.max(0, tableRect.x - flowRect.x), pageIndex: frame.pageIndex });
}

/**
 * Derives the square-wrap exclusion of a floating table that leaves side flow.
 * The rectangle grows by the distances from text; a side closer than 6.35 mm
 * to the body edge takes the whole side, so no sliver of text runs there.
 *
 * @param placement - Canonical floating placement.
 * @param flowRect - Table box in source-flow coordinates.
 * @param tableRect - Measured visual table rectangle in source-flow coordinates.
 * @param frame - Page references and translation of the holding page.
 * @returns Exclusion in source-flow coordinates.
 */
export function resolveQuireTableFloatingExclusion(placement: QuireTableFloatingPlacement, flowRect: QuireRect,
  tableRect: QuireRect, frame: QuireTableFloatingFrame): QuireTableFloatingExclusion {
  if (placement.upright === true) {
    const box = resolveUprightBox(flowRect, tableRect, frame);
    const rect = { ...box, x: box.x - frame.dx, y: box.y - frame.dy };
    return { rect, geometry: { kind: "rectangle", bounds: rect, side: "both",
      clearance: { blockStart: 0, inlineEnd: 0, blockEnd: 0, inlineStart: 0 } } };
  }
  const origin = resolveQuireTableFloatingFramePosition(placement, flowRect, tableRect, frame);
  const { top, right, bottom, left } = placement.clearances, body = frame.bodyRect;
  let start = origin.x - left, end = origin.x + tableRect.width + right;
  if (start < body.x + floatingTableMinimumSideGap) start = body.x;
  if (end > body.x + body.width - floatingTableMinimumSideGap) end = body.x + body.width;
  const rect = { x: start - frame.dx, y: origin.y - top - frame.dy, width: Math.max(0, end - start),
    height: tableRect.height + top + bottom };
  return { rect, geometry: { kind: "rectangle", bounds: rect, side: "both",
    clearance: { blockStart: 0, inlineEnd: 0, blockEnd: 0, inlineStart: 0 } } };
}

/**
 * Resolves the page-space box an upright table occupies in turned text: at the start of the line where
 * the table is anchored, with the table's height along the line and its width across the lines.
 *
 * @param flowRect - Table box in source-flow coordinates.
 * @param tableRect - Measured visual table rectangle.
 * @param frame - Page translation of the holding page.
 * @returns Page-space box in the logical text space.
 */
function resolveUprightBox(flowRect: QuireRect, tableRect: QuireRect, frame: QuireTableFloatingFrame): QuireRect {
  return { x: flowRect.x + frame.dx, y: flowRect.y + frame.dy, width: tableRect.height, height: tableRect.width };
}

import { sharesInlineFit } from "../width-group";
import { expandTextSlotAdvances } from "../../../text-spacing/spacing";
import type { ShapedRunData } from "../shaping";
import type { RunGrapheme } from "../units";

export { canDistributeGrapheme } from "../../../text-spacing/spacing";

/** Adapts immutable shaping evidence to the shared neutral spacing allocator.
 * @param graphemes - Source graphemes. @param advances - Mutable layout-only advances.
 * @param width - Local slot width. @param shaped - Immutable shaping products.
 * @param mode - Justification or distribution. @returns Changed trailing advances. */
export function expandSlotAdvances(graphemes: readonly RunGrapheme[], advances: number[], width: number,
  shaped: ReadonlyMap<number, ShapedRunData>, mode: "justify" | "distribute"): ReadonlyMap<number, number> {
  return expandTextSlotAdvances(graphemes, advances, width, mode, (current, next) =>
    sharesInlineFit(current, next) || shaped.get(next.run)?.ligatureBaseByOffset.has(next.offset) === true
    || shaped.get(current.run)?.ligatureBaseByOffset.has(current.offset) === true);
}

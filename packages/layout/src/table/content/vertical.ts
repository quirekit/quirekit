import type { QuireBlockFlowInput } from "../../block-flow/types";
import type { QuireTableCellBlockFlowLayout } from "./types";

/** Rounding slack when grouping fragments of the first line by top edge. */
const lineTolerance = 0.5;

/**
 * Measures how high a vertical cell would be with only its first paragraph,
 * emptied, as content: the first paragraph's spacing around its first line.
 *
 * Vertical content does not grow its row, but the paragraph mark of the first
 * paragraph still occupies one horizontal line, as in Word.
 *
 * @param layout - Cell content measured horizontally at the physical width.
 * @returns Row-height contribution in CSS pixels, excluding cell insets.
 */
export function measureQuireVerticalTableCellRowContribution<Input extends QuireBlockFlowInput>(
  layout: QuireTableCellBlockFlowLayout<Input>
): number {
  const first = layout.children[0];
  if (first === undefined) return 0;
  const fragments = first.textFragments ?? [];
  const top = Math.min(...fragments.map((fragment) => fragment.rect.y));
  const lineBottom = fragments.length === 0
    ? first.minHeight ?? 0
    : Math.max(...fragments
      .filter((fragment) => fragment.rect.y < top + lineTolerance)
      .map((fragment) => fragment.rect.y + fragment.rect.height));
  return (first.spacingBefore ?? 0) + lineBottom + (first.spacingAfter ?? 0);
}

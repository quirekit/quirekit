import { parseQuireFontPixelSize } from "../../../core/font/size";
import type { BreakUnit, RunGrapheme } from "../units";
import type { LineSlotRun } from "./types";

/** Horizontally set ideographic punctuation whose ink occupies the leading half. */
const trailingBearing = new Set(["、", "。", "，"]);

/**
 * Records the available trailing side bearing once, using real shaped advances.
 * Explicit tabs, objects and RTL text retain their independent placement.
 * @param units - Original source units in logical order.
 * @param measure - Cached natural advance of a unit in CSS pixels.
 * @returns Capacity by source grapheme, absent when no adjustment is possible.
 */
export function collectPunctuationCapacity(units: readonly BreakUnit[], measure: (index: number) => number):
ReadonlyMap<RunGrapheme, number> | undefined {
  const capacity = new Map<RunGrapheme, number>();
  for (const [index, unit] of units.entries()) {
    const first = unit.graphemes[0]!;
    if (unit.text === "\t" || first.replacementInlineSize !== undefined || (first.level ?? 0) % 2) return undefined;
    // A bearing already removed by adjacent-mark compression cannot yield again.
    if (!first.inlineFit && unit.graphemes.length === 1 && trailingBearing.has(unit.text) && !((units[index + 1]?.graphemes[0]?.spacingBefore ?? 0) < 0)) {
      const em = parseQuireFontPixelSize(first.font);
      const width = measure(index) - (first.spacingBefore ?? 0);
      // A fallback or proportional glyph may already have a trimmed bearing.
      // Admit only a measured em cell, allowing browser subpixel rounding.
      if (em !== null && Math.abs(width - em * (first.horizontalScale ?? 1)) <= 1 / 64) {
        capacity.set(first, width / 2);
      }
    }
  }
  return capacity.size ? capacity : undefined;
}

/** @param graphemes - An original source group. @param capacity - Measured bearings.
 * @returns Maximum reduction available in the group, in CSS pixels. */
export function sumPunctuationCapacity(graphemes: readonly RunGrapheme[], capacity: ReadonlyMap<RunGrapheme, number>): number {
  return graphemes.reduce((sum, grapheme) => sum + (capacity.get(grapheme) ?? 0), 0);
}

/**
 * Distributes only the physical slot's deficit over elastic bearings. Paint
 * origins, cluster advances and caret stops consequently share the same shift.
 * @param slot - Source glyphs and their measured fitting capacity.
 * @param advances - Layout-only advance copy, including automatic spacing.
 * @param spacing - Per-cluster advance deltas for independently positioned paint.
 */
export function fitPunctuationAdvances(slot: LineSlotRun, advances: number[], spacing: Map<number, number>): void {
  let end = advances.length;
  while (end > 0 && slot.graphemes[end - 1]!.text === " ") end--;
  let width = 0, available = 0;
  for (let i = 0; i < end; i++) {
    width += advances[i]!;
    available += slot.punctuation!.get(slot.graphemes[i]!) ?? 0;
  }
  if (width <= slot.slot.width || available === 0) return;
  const fraction = Math.min(1, (width - slot.slot.width) / available);
  for (let i = 0; i < end; i++) {
    const reduction = (slot.punctuation!.get(slot.graphemes[i]!) ?? 0) * fraction;
    if (reduction === 0) continue;
    advances[i] = advances[i]! - reduction;
    spacing.set(i, (spacing.get(i) ?? 0) - reduction);
  }
}

import type { RunGrapheme } from "./graphemes";

/**
 * @param left - Previous logical grapheme.
 * @param right - Next logical grapheme.
 * @returns Whether the boundary lies inside one contiguous fitted span.
 */
export function sharesInlineFit(left: RunGrapheme | undefined, right: RunGrapheme | undefined): boolean {
  const fit = left?.inlineFit;
  return fit !== undefined && fit.key === right?.inlineFit?.key && fit.width === right.inlineFit.width;
}

/**
 * Reconciles the advance reserved at wrapping with the actual shaped clusters.
 * The final stop absorbs the remaining space without stretching the last glyph.
 * @param items - Logical slot contents, retaining their source offsets.
 * @param advances - Layout-only advances before alignment.
 * @param slotWidth - Available physical inline space, independent of page zoom.
 * @param spacing - Corrections that require independently positioned painting.
 */
export function settleWidthGroups(
  items: readonly RunGrapheme[], advances: number[], slotWidth: number, spacing: Map<number, number>
): void {
  for (let start = 0; start < items.length;) {
    const fit = items[start]!.inlineFit;
    if (!fit) { start++; continue; }
    let end = start + 1, width = advances[start]!;
    while (sharesInlineFit(items[start], items[end])) width += advances[end++]!;
    // An oversized group occupies its own slot. When only trailing blank
    // space crosses the clip, keep the last caret visible at the slot edge.
    const inkEnd = width - Math.max(0, items[end - 1]!.letterSpacing ?? 0);
    const target = start === 0 && end === items.length && inkEnd <= slotWidth
      ? Math.min(slotWidth, fit.width) : fit.width;
    const correction = target - width;
    if (Math.abs(correction) > 1e-6) {
      // Never reverse the last caret if shaping and native metrics disagree.
      const shrinkAll = advances[end - 1]! + correction < 0;
      for (let i = shrinkAll ? start : end - 1; i < end; i++) {
        const delta = shrinkAll ? advances[i]! * (target / width - 1) : correction;
        advances[i] = advances[i]! + delta;
        spacing.set(i, (spacing.get(i) ?? 0) + delta);
      }
    }
    start = end;
  }
}

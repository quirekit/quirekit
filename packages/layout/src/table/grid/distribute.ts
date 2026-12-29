/** @param widths - Widths to add. @returns Their sum. */
export function sumWidths(widths: readonly number[]): number {
  return widths.reduce((total, width) => total + width, 0);
}

/**
 * Grows widths toward one level of targets, proportionally when they do not all fit.
 *
 * @param widths - Mutable widths.
 * @param targets - Target per width, null where the level does not apply.
 * @param total - Width all of them share.
 * @returns Whether every target was reached.
 */
export function growToLevel(widths: number[], targets: readonly (number | null)[], total: number): boolean {
  const lack = widths.map((width, index) => Math.max(0, (targets[index] ?? width) - width));
  const room = Math.max(0, total - sumWidths(widths));
  const all = sumWidths(lack);
  // A rounding error in the sum must not count as a shortage.
  const part = all > room + 0.01 ? room / all : 1;
  for (const [index, width] of widths.entries()) widths[index] = width + lack[index]! * part;
  return part === 1;
}

/**
 * Takes from the widest widths until they add up to the total.
 *
 * @param widths - Widths that do not fit.
 * @param total - Width they have to share.
 * @returns Widths in the same order, each at least one pixel.
 */
export function cutWidths(widths: readonly number[], total: number): readonly number[] {
  const cut = [...widths];
  let left = total;
  const order = widths.map((_, index) => index).sort((a, b) => widths[a]! - widths[b]!);
  for (const [rank, index] of order.entries()) {
    cut[index] = Math.max(1, Math.min(widths[index]!, left / (widths.length - rank)));
    left -= cut[index]!;
  }
  return cut;
}

/** @param width - Text box width after padding and independent cell decorations.
 * @param advance - Measured width of the complete formatted value.
 * @returns Whole copies that fit, or one clipped copy when the value is wider than the box. */
export function workbookFillCopies(width: number, advance: number): number {
  const copies = Math.floor(width / advance);
  return advance > 0 && Number.isFinite(copies) ? Math.max(1, copies) : 1;
}

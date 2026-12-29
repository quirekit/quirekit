import type { EditorBlockOccurrence } from "./types";

/**
 * Keeps the blocks in the pointer's text column, so a block beside it at the same height is no drop target.
 * The column is the one holding the horizontally nearest block; indented blocks of that column stay in.
 * @param occurrences - Nearby blocks.
 * @param x - Client x.
 * @param y - Client y.
 * @returns Blocks overlapping the pointer's column, in the given order.
 */
export function filterEditorBlockColumn(occurrences: readonly EditorBlockOccurrence[], x: number, y: number): readonly EditorBlockOccurrence[] {
  let nearest: EditorBlockOccurrence["fragment"]["rect"] | null = null, gap = Infinity, distance = Infinity;
  for (const { fragment: { rect } } of occurrences) {
    const dx = Math.max(rect.x - x, x - rect.x - rect.width, 0), dy = Math.max(rect.y - y, y - rect.y - rect.height, 0);
    if (dx < gap || dx === gap && dy < distance) { nearest = rect; gap = dx; distance = dy; }
  }
  if (!nearest) return occurrences;
  const { x: left, width } = nearest;
  return occurrences.filter(({ fragment: { rect } }) => rect.x < left + width && rect.x + rect.width > left);
}

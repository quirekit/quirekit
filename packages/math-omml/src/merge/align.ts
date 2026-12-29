/** Largest comparison table; longer middles only keep their common ends. */
const tableLimit = 1_000_000;

/**
 * Pairs equal items of two sequences in order: common ends first, then a longest common subsequence between them.
 * @param before - Original keys.
 * @param after - New keys.
 * @returns For each new item, the index of its original, or -1.
 */
export function alignKeys(before: readonly string[], after: readonly string[]): readonly number[] {
  const pairs = Array.from({ length: after.length }, () => -1);
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) { pairs[start] = start; start++; }
  let endBefore = before.length, endAfter = after.length;
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) pairs[--endAfter] = --endBefore;
  const rows = endBefore - start, columns = endAfter - start;
  if (rows === 0 || columns === 0 || rows * columns > tableLimit) return pairs;
  // lengths[r][c] is the best match count of the suffixes starting at r and c.
  const width = columns + 1;
  const lengths = new Uint32Array((rows + 1) * width);
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = columns - 1; c >= 0; c--) {
      lengths[r * width + c] = before[start + r] === after[start + c]
        ? lengths[(r + 1) * width + c + 1]! + 1 : Math.max(lengths[(r + 1) * width + c]!, lengths[r * width + c + 1]!);
    }
  }
  for (let r = 0, c = 0; r < rows && c < columns;) {
    if (before[start + r] === after[start + c]) { pairs[start + c] = start + r; r++; c++; }
    else if (lengths[(r + 1) * width + c]! >= lengths[r * width + c + 1]!) r++;
    else c++;
  }
  return pairs;
}

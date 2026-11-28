import type { Delta } from "../types";

/**
 * Ranges of the document before a change that the change touches, in
 * document positions (one token per position): deleted and patched spans,
 * and an empty range where it inserts. Document attribute patches are not
 * positions and are left out.
 *
 * @param delta - Change against the document.
 * @returns `[from, to)` ranges in order.
 */
export function touchedRanges(delta: Delta): [number, number][] {
  const ranges: [number, number][] = [];
  let pos = 0;
  for (const op of delta.ops) {
    if ("retain" in op) {
      if (op.patch !== undefined) ranges.push([pos, pos + op.retain]);
      pos += op.retain;
    } else if ("delete" in op) {
      ranges.push([pos, pos + op.delete]);
      pos += op.delete;
    } else {
      ranges.push([pos, pos]);
    }
  }
  return ranges;
}

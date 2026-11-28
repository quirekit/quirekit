import type { Delta } from "../../types";

/**
 * Maps a position of the document before a change to the document after it.
 * A position inside deleted content lands where the deletion was.
 *
 * @param delta - Change.
 * @param pos - Position before the change.
 * @param assoc - Side of an insertion at exactly `pos` to stay on: negative keeps the position before it.
 * @returns Position after the change.
 */
export function mapForward(delta: Delta, pos: number, assoc = 1): number {
  let before = 0;
  let after = 0;
  for (const op of delta.ops) {
    if ("retain" in op) {
      if (pos < before + op.retain) return after + pos - before;
      before += op.retain;
      after += op.retain;
    } else if ("insert" in op) {
      if (pos === before && assoc < 0) return after;
      after += op.insert.length;
    } else {
      if (pos < before + op.delete) return after;
      before += op.delete;
    }
  }
  return after + pos - before;
}

/**
 * Maps a position of the document after a change back to the document
 * before it. A position inside inserted content lands where the insertion was.
 *
 * @param delta - Change.
 * @param pos - Position after the change.
 * @returns Position before the change.
 */
export function mapBackward(delta: Delta, pos: number): number {
  let before = 0;
  let after = 0;
  for (const op of delta.ops) {
    if ("retain" in op) {
      if (pos < after + op.retain) return before + pos - after;
      before += op.retain;
      after += op.retain;
    } else if ("insert" in op) {
      if (pos < after + op.insert.length) return before;
      after += op.insert.length;
    } else {
      before += op.delete;
    }
  }
  return before + pos - after;
}

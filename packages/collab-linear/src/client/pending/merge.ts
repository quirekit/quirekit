import type { Node } from "@quirekit/pm-model";
import type { Delta } from "../../types";

/** Longest gap between two pieces of typing that still merge into one change. */
export const MERGE_WINDOW_MS = 1000;
/** Most characters one merged change may insert. */
export const MERGE_LIMIT = 64 * 1024;

/**
 * Tells whether two consecutive unsent changes merge into one (proposal
 * R18): both only insert and delete characters, without patches or document
 * attributes, inside the same textblock of the current document.
 *
 * @param previous - Earlier change; the editor document before `next` is its result.
 * @param next - Later change.
 * @param doc - Editor document after `next`.
 * @returns Whether they merge.
 */
export function mergesWith(previous: Delta, next: Delta, doc: Node): boolean {
  if (!plainText(previous) || !plainText(next)) return false;
  if (inserted(previous) + inserted(next) > MERGE_LIMIT) return false;
  const earlier = changedRange(previous);
  const later = changedRange(next);
  if (earlier === null || later === null) return false;
  const from = mapPosition(next, earlier[0], -1), to = mapPosition(next, earlier[1], 1);
  const $start = doc.resolve(Math.min(from, later[0])), $end = doc.resolve(Math.max(to, later[1]));
  return $start.parent.isTextblock && $start.sameParent($end);
}

/**
 * Tells whether a change only inserts and deletes characters.
 *
 * @param delta - Change.
 * @returns Whether it is plain text editing.
 */
function plainText(delta: Delta): boolean {
  if (delta.root !== undefined) return false;
  return delta.ops.every((op) => {
    if ("retain" in op) return op.patch === undefined;
    if ("insert" in op) return op.insert.every((token) => token.k === "c");
    return op.shape.every((item) => typeof item === "number");
  });
}

/**
 * Counts the characters a change inserts.
 *
 * @param delta - Change.
 * @returns Inserted tokens.
 */
function inserted(delta: Delta): number {
  return delta.ops.reduce((sum, op) => sum + ("insert" in op ? op.insert.length : 0), 0);
}

/**
 * Finds the range a change touched, in positions of its result.
 *
 * @param delta - Change.
 * @returns Start and end, or null for an empty change.
 */
function changedRange(delta: Delta): [number, number] | null {
  let pos = 0, from = Number.POSITIVE_INFINITY, to = Number.NEGATIVE_INFINITY;
  for (const op of delta.ops) {
    if ("retain" in op) { pos += op.retain; continue; }
    from = Math.min(from, pos);
    if ("insert" in op) pos += op.insert.length;
    to = Math.max(to, pos);
  }
  return from > to ? null : [from, to];
}

/**
 * Maps a position of a change's base to its result.
 *
 * @param delta - Change.
 * @param pos - Base position.
 * @param assoc - Side an insert at the position goes to: -1 keeps the position before it.
 * @returns Result position.
 */
function mapPosition(delta: Delta, pos: number, assoc: -1 | 1): number {
  let before = 0, after = 0;
  for (const op of delta.ops) {
    if ("insert" in op) { if (before < pos || (before === pos && assoc > 0)) after += op.insert.length; continue; }
    const length = "retain" in op ? op.retain : op.delete;
    if (before + length > pos) return "retain" in op ? after + pos - before : after;
    before += length;
    if ("retain" in op) after += length;
  }
  return after + pos - before;
}

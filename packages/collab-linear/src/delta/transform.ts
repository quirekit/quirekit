import type { Delta, Op, Token } from "../types";
import { DeltaBuilder } from "./builder";
import { planBoundaries } from "./boundaries";
import { OpIterator } from "./iterator";
import { transformPatch } from "./patch";
import { shapeOf } from "./shape";

/** The base token before the current position was kept. */
const Kept = 0;
/** It was deleted as partial content. */
const Partial = 1;
/** It was deleted as part of a whole node. */
const Whole = 2;

/**
 * Transforms `b` so it applies after `a`; both were made against the same
 * document. The server order decides ties: the earlier change's insert goes
 * first at a shared position, and the later change wins a shared key.
 *
 * At a shared position a paragraph boundary goes before plain content, so
 * text typed where another user splits stays with the following text in
 * either server order; other ties follow the server order.
 *
 * Content one side deleted takes the other side's edits on it with it. An
 * insert whose neighbours on both sides were deleted, at least one of them
 * inside a whole deleted node, is deleted too, so removing a row, a
 * paragraph or a control wins over typing in it in either server order
 * instead of leaving orphan content at the deletion point. Deleting text, or
 * only the boundaries of partly deleted paragraphs as a join or a selection
 * across paragraphs does, keeps the insert at the deletion point.
 *
 * Both sides inserting the same single container boundary at one position,
 * as two users lifting or wrapping the same block do, insert it once: the
 * later copy would leave an unbalanced or empty container. A paragraph split
 * inserts a close and an open together and still counts once per user.
 *
 * Removed boundaries take effect in pairs, and an empty node someone types
 * into survives its removal; `planBoundaries` decides where.
 *
 * @param a - Change already applied.
 * @param b - Change to transform.
 * @param aFirst - Whether `a` precedes `b` in server order.
 * @param report - Receives whether `b`'s deletion took content `a` inserted.
 * @returns `b` rebased onto `a`.
 */
export function transform(a: Delta, b: Delta, aFirst: boolean, report?: { swallowed: boolean }): Delta {
  const left = new OpIterator(a.ops);
  const right = new OpIterator(b.ops);
  const out = new DeltaBuilder();
  // How each side treated the base token just before the current position.
  let leftDeleting = Kept;
  let rightDeleting = Kept;
  const plan = planBoundaries(a, b);
  const marks = [...new Set([...plan.keep, ...plan.restore.keys()])].sort((x, y) => x - y);
  // Base position of the next token both sides cover; inserts do not advance it.
  let base = 0;
  while (left.hasNext() || right.hasNext()) {
    if (sameBoundary(left.peek(), right.peek())) {
      left.next();
      right.next();
      out.retain(1);
    } else if (left.peekType() === "insert" && (right.peekType() !== "insert" || insertsFirst(left.peek()!, right.peek()!, aFirst))) {
      const inserted = left.next();
      const tokens = "insert" in inserted ? inserted.insert : [];
      if (swallows(right, rightDeleting)) {
        out.delete(tokens.length, true, shapeOf(tokens));
        if (report !== undefined) report.swallowed = true;
      } else out.retain(tokens.length);
    } else if (right.peekType() === "insert") {
      const op = right.next();
      if (plan.sheltered.has(base) || !swallows(left, leftDeleting)) out.push(op);
    } else {
      // Past the end of `b` only boundaries it puts back remain to emit.
      if (!right.hasNext() && !marks.some((pos) => pos >= base)) break;
      // Positions the plan adjusts are taken one token at a time.
      const mark = marks.find((pos) => pos >= base);
      const length = Math.min(left.peekLength(), right.peekLength(), mark === undefined ? Number.POSITIVE_INFINITY : mark === base ? 1 : mark - base);
      const mine = left.next(length);
      const theirs = right.next(length);
      const at = base;
      base += length;
      const kept = "delete" in theirs && plan.keep.has(at);
      leftDeleting = deletion(mine);
      rightDeleting = kept ? Kept : deletion(theirs);
      if ("delete" in mine) {
        const restored = plan.restore.get(at);
        if (restored !== undefined) out.insert([restored]);
        continue;
      }
      if (kept) { out.retain(length); continue; }
      if ("delete" in theirs) { out.delete(length, theirs.structural === true, theirs.shape); continue; }
      if ("retain" in theirs) {
        const patch = "retain" in mine ? transformPatch(mine.patch, theirs.patch, aFirst) : theirs.patch;
        out.retain(length, patch);
      }
    }
  }
  return out.build(transformPatch(a.root, b.root, aFirst));
}

/**
 * Classifies how an op treated the base tokens it covered.
 *
 * @param op - Op taken from one side.
 * @returns Deletion kind.
 */
function deletion(op: Op): number {
  if (!("delete" in op)) return Kept;
  return op.structural === true ? Whole : Partial;
}

/**
 * Tells whether a side deletes the base tokens on both sides of the current
 * position with at least one of them inside a whole deleted node. Such an
 * insert would land inside content that is gone; text inserted where only
 * partial content was deleted on both sides stays at the deletion point.
 *
 * @param side - Iterator of the deleting side.
 * @param before - How that side treated the token before the position.
 * @returns Whether a concurrent insert here is deleted with the run.
 */
function swallows(side: OpIterator, before: number): boolean {
  const op = side.peek();
  if (before === Kept || op === undefined || !("delete" in op)) return false;
  return before === Whole || op.structural === true;
}

/**
 * Decides which of two inserts at the same position goes first.
 *
 * @param a - Insert of the applied change.
 * @param b - Insert of the change being transformed.
 * @param aFirst - Whether `a` precedes `b` in server order.
 * @returns Whether `a`'s insert goes first.
 */
function insertsFirst(a: Op, b: Op, aFirst: boolean): boolean {
  const aBoundary = "insert" in a && a.insert[0]?.k === "x";
  const bBoundary = "insert" in b && b.insert[0]?.k === "x";
  return aBoundary === bBoundary ? aFirst : aBoundary;
}

/**
 * Tells whether two ops insert the same single container boundary: one close
 * token, or one open token of the same type and attributes.
 *
 * @param a - Current op of the applied change.
 * @param b - Current op of the change being transformed.
 * @returns Whether `b`'s insert duplicates `a`'s.
 */
function sameBoundary(a: Op | undefined, b: Op | undefined): boolean {
  if (a === undefined || b === undefined || !("insert" in a) || !("insert" in b) || a.insert.length !== 1 || b.insert.length !== 1) return false;
  const [x, y] = [a.insert[0]!, b.insert[0]!] as [Token, Token];
  if (x.k === "x" && y.k === "x") return true;
  return x.k === "o" && y.k === "o" && x.t === y.t && sameAttrs(x.a, y.a);
}

/**
 * Compares two flattened attribute maps.
 *
 * @param a - First map.
 * @param b - Second map.
 * @returns Whether both hold the same keys and values.
 */
function sameAttrs(a: Readonly<Record<string, unknown>>, b: Readonly<Record<string, unknown>>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && JSON.stringify(a[key]) === JSON.stringify(b[key]));
}

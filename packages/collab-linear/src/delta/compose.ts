import { patchAttrs } from "../tokens/attrs";
import { TYPE_KEY } from "../tokens/retype";
import type { Delta, KeyApplicability, Patch, Token } from "../types";
import { DeltaBuilder } from "./builder";
import { OpIterator } from "./iterator";

/**
 * Composes two consecutive changes into one: applying the result to the
 * base equals applying `a` and then `b`. Text `a` inserts and `b` deletes
 * cancels out; a patch `b` writes on text `a` inserts lands in the inserted
 * tokens; patches on kept tokens merge with `b`'s values winning.
 *
 * @param a - First change.
 * @param b - Change made after `a`.
 * @param applies - Key applicability, used to patch inserted tokens.
 * @returns The combined change.
 */
export function compose(a: Delta, b: Delta, applies: KeyApplicability): Delta {
  const left = new OpIterator(a.ops);
  const right = new OpIterator(b.ops);
  const out = new DeltaBuilder();
  while (left.hasNext() || right.hasNext()) {
    // `b`'s inserts and `a`'s deletes take no part of the other change's length.
    if (right.peekType() === "insert") { out.push(right.next()); continue; }
    if (left.peekType() === "delete") { out.push(left.next()); continue; }
    const length = Math.min(left.peekLength(), right.peekLength());
    const mine = left.next(length);
    const theirs = right.next(length);
    if ("insert" in mine) {
      if ("delete" in theirs) continue;
      const patch = "retain" in theirs ? theirs.patch : undefined;
      out.insert(patch === undefined ? mine.insert : mine.insert.map((token) => patchToken(token, patch, applies)));
      continue;
    }
    if ("delete" in theirs) { out.delete(theirs.delete, theirs.structural === true, theirs.shape); continue; }
    if ("retain" in mine && "retain" in theirs) out.retain(theirs.retain, mergePatches(mine.patch, theirs.patch));
  }
  return out.build(mergePatches(a.root, b.root));
}

/**
 * Merges two patches written one after the other.
 *
 * @param first - Earlier patch.
 * @param second - Later patch, whose values win.
 * @returns Combined patch, or undefined when neither exists.
 */
function mergePatches(first: Patch | undefined, second: Patch | undefined): Patch | undefined {
  if (first === undefined) return second;
  return second === undefined ? first : { ...first, ...second };
}

/**
 * Applies a patch to an inserted token.
 *
 * @param token - Inserted token.
 * @param patch - Patch written over it.
 * @param applies - Key applicability.
 * @returns Patched token.
 */
function patchToken(token: Token, patch: Patch, applies: KeyApplicability): Token {
  if (token.k === "x") return token;
  let next = token;
  const type = patch[TYPE_KEY];
  if (next.k === "o" && typeof type === "string" && type !== next.t && applies(next, TYPE_KEY) && applies.retype !== undefined) next = applies.retype(next, type);
  const attrs = patchAttrs(next, patch, applies);
  return attrs === next.a ? next : { ...next, a: attrs };
}

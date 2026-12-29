import { tagOf } from "../decode/nodes";
import { visibleTokens } from "../tokens/tokenize";
import type { OmmlToken } from "../tokens/types";
import type { OmmlElement } from "../types";
import { alignKeys } from "./align";
import { formatOf, type InheritedFormat } from "./format";
import { donorsOf, insertTokens, tokenKey } from "./insert";
import type { MergeState } from "./types";

/**
 * Merges the content of one slot: unchanged tokens are the original ones, everything without width stays beside its
 * neighbours, and new content continues the formatting around it.
 * @param base - Original tokens.
 * @param edited - Tokens of the encoded edit.
 * @param state - Merge bookkeeping.
 * @param around - Formatting for content of an originally empty slot.
 * @returns Merged tokens; they read exactly like `edited`.
 */
export function mergeTokens(base: readonly OmmlToken[], edited: readonly OmmlToken[], state: MergeState, around?: InheritedFormat): readonly OmmlToken[] {
  const box = edited.length > 0 && base.every(isMarkToken) ? base.find(isEmptyBox) : undefined;
  if (box !== undefined) {
    const at = base.indexOf(box), path = [...box.path, box.node!];
    return [...base.slice(0, at), ...insertTokens(visibleTokens(edited), [], [], state, around, path), ...base.slice(at + 1)];
  }
  const places = base.flatMap((token, index) => token.kind === "mark" ? [] : [index]);
  const before = places.map(index => base[index]!), after = visibleTokens(edited);
  const pairs = alignKeys(before.map(tokenKey), after.map(tokenKey));
  const out: OmmlToken[] = [];
  let place = 0, visible = 0;
  for (let start = 0, index = 0; index <= after.length; index++) {
    const pair = index === after.length ? before.length : pairs[index]!;
    if (pair < 0) continue;
    // Everything between two kept tokens: removed content, marks beside it, and what replaces it.
    const end = places[pair] ?? base.length, span = base.slice(place, end), removed = before.slice(visible, pair);
    const left = before[visible - 1], right = before[pair];
    const split = removed.length > 0 ? span.indexOf(removed[0]!) : insertionPoint(span, right === undefined);
    const format = formatOf(removed[0]) ?? formatOf(left) ?? formatOf(right) ?? around;
    out.push(...span.slice(0, split).filter(isMarkToken),
      ...insertTokens(after.slice(start, index), removed, donorsOf(removed), state, format, commonPath(left, right)),
      ...span.slice(split).filter(isMarkToken));
    if (right !== undefined) out.push(right);
    place = end + 1;
    visible = pair + 1;
    start = index + 1;
  }
  return closeWrappers(before, out);
}

/**
 * Reports whether a token has no width.
 * @param token - Token.
 * @returns Whether it is a mark.
 */
function isMarkToken(token: OmmlToken): boolean {
  return token.kind === "mark";
}

/**
 * Reports whether a token is an empty grouping box, which new content fills.
 * @param token - Token without width.
 * @returns Whether it is an `m:box` or a visible `m:phant` without content.
 */
function isEmptyBox(token: OmmlToken): boolean {
  return token.node !== undefined && /^m:(?:box|phant)$/u.test(tagOf(token.node) ?? "");
}

/**
 * Chooses where new content goes among marks when nothing was removed: behind them, but before a line end.
 * @param span - Marks between two kept tokens.
 * @param last - Whether they end the slot.
 * @returns Index in the span.
 */
function insertionPoint(span: readonly OmmlToken[], last: boolean): number {
  const line = last ? span.findIndex(token => token.node !== undefined && tagOf(token.node) === "w:br") : -1;
  return line < 0 ? span.length : line;
}

/**
 * Finds the wrappers that contain both neighbours; new content between them belongs inside as well.
 * @param left - Kept token before.
 * @param right - Kept token after.
 * @returns Shared wrappers, outermost first.
 */
function commonPath(left: OmmlToken | undefined, right: OmmlToken | undefined): readonly OmmlElement[] {
  if (left === undefined || right === undefined) return [];
  const length = left.path.findIndex((wrapper, index) => wrapper !== right.path[index]);
  return length < 0 ? left.path : left.path.slice(0, length);
}

/**
 * Drops wrappers whose whole visible content was removed; the marks they held stay.
 * @param before - Original visible tokens.
 * @param out - Merged tokens.
 * @returns Tokens with their remaining wrappers.
 */
function closeWrappers(before: readonly OmmlToken[], out: readonly OmmlToken[]): readonly OmmlToken[] {
  const filled = new Set(before.flatMap(token => token.path));
  const kept = new Set(visibleTokens(out).flatMap(token => token.path));
  return out.map(token => token.kind === "mark" && token.path.some(wrapper => filled.has(wrapper) && !kept.has(wrapper))
    ? { ...token, path: token.path.filter(wrapper => !filled.has(wrapper) || kept.has(wrapper)) } : token);
}

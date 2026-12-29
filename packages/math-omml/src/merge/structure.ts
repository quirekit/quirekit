import { decodeSlot, decodeStructure, slotTokens } from "../decode/decode";
import { numberText, splitNumber } from "../decode/arrays";
import { child, childrenOf, tagOf, toggle } from "../decode/nodes";
import { visibleTokens } from "../tokens/tokenize";
import type { DecodeScope, OmmlToken } from "../tokens/types";
import type { OmmlElement } from "../types";
import { element, withChildren } from "../xml/build";
import { alignKeys } from "./align";
import { formatOf, type InheritedFormat } from "./format";
import { adoptSlot } from "./insert";
import { propertyCandidates } from "./properties";
import { rebuildNodes, slotProperties } from "./rebuild";
import { isProperties, slotScope } from "./slots";
import { mergeTokens } from "./tokens";
import type { MergeState } from "./types";

/** Script structures that turn into each other when a script is added or removed. */
const scripts = new Set(["m:sSub", "m:sSup", "m:sSubSup"]);

/** Structures with any number of equal slots. */
const lists = new Set(["m:d", "m:eqArr", "m:m"]);

/** Slots whose content Word keeps while a property hides them. */
const hidden: Readonly<Record<string, string>> = { "m:deg": "m:degHide", "m:sub": "m:subHide", "m:sup": "m:supHide" };

/**
 * Merges one structure that was edited in place.
 * @param before - Original structure.
 * @param after - Encoded structure.
 * @param state - Merge bookkeeping.
 * @param format - Formatting for content of originally empty slots.
 * @returns Structure that keeps as much of the original as reads like the edit, or undefined when they do not match.
 */
export function mergeStructure(before: OmmlElement, after: OmmlElement, state: MergeState, format: InheritedFormat | undefined): OmmlElement | undefined {
  const tag = tagOf(after)!, original = tagOf(before)!;
  if (tag !== original && !(scripts.has(tag) && scripts.has(original))) return undefined;
  // A failed attempt must not keep removed content claimed.
  const used = new Set(state.used);
  const slots = lists.has(tag) ? mergeSlotList(slotsIn(before), slotsIn(after), slotScope(tag, "m:e"), state, format) : slotsIn(after).map((slot) => {
    const name = tagOf(slot)!, own = child(before, name);
    const flag = hidden[name];
    if (own !== undefined && flag !== undefined && toggle(child(after, `${tag}Pr`), flag) === true) return own;
    return mergeSlot(own, slot, slotScope(tag, name), state, format);
  });
  const latex = decodeStructure(after);
  for (const properties of propertyCandidates(before, after)) {
    const candidate = tag === original ? withChildren(before, [properties, ...slots]) : element(tag, [properties, ...slots]);
    if (decodeStructure(candidate) === latex) return candidate;
  }
  state.used.clear();
  for (const token of used) state.used.add(token);
  return undefined;
}

/**
 * Lists the slots or rows of a structure.
 * @param node - Structure element.
 * @returns Children other than properties.
 */
function slotsIn(node: OmmlElement): readonly OmmlElement[] {
  return childrenOf(node).filter((item): item is OmmlElement => tagOf(item) !== undefined && !isProperties(item as OmmlElement));
}

/**
 * Writes the source of a slot or matrix row for comparison.
 * @param slot - Slot or `m:mr`.
 * @param scope - How its text is read.
 * @returns Comparison key.
 */
function slotKey(slot: OmmlElement, scope: DecodeScope): string {
  return tagOf(slot) === "m:mr" ? slotsIn(slot).map(cell => decodeSlot(cell)).join(" & ") : decodeSlot(slot, scope);
}

/**
 * Merges rows, cells or delimiter slots; equal ones stay, the others are matched in order between them.
 * @param before - Original slots.
 * @param after - Encoded slots.
 * @param scope - How their text is read.
 * @param state - Merge bookkeeping.
 * @param format - Formatting for content of originally empty slots.
 * @returns One slot per encoded slot.
 */
export function mergeSlotList(before: readonly OmmlElement[], after: readonly OmmlElement[], scope: DecodeScope, state: MergeState, format: InheritedFormat | undefined): readonly OmmlElement[] {
  const pairs = alignKeys(before.map(slot => slotKey(slot, scope)), after.map(slot => slotKey(slot, scope)));
  let next = 0;
  return after.map((slot, index) => {
    const pair = pairs[index]!;
    if (pair >= 0) {
      next = pair + 1;
      return before[pair]!;
    }
    // The next kept slot bounds the originals that this one may continue.
    const limit = pairs.slice(index).find(item => item >= 0) ?? before.length;
    const own = next < limit ? before[next++] : undefined;
    if (tagOf(slot) !== "m:mr") return mergeSlot(own, slot, scope, state, format);
    const cells = mergeSlotList(own === undefined ? [] : slotsIn(own), slotsIn(slot), {}, state, format);
    return own === undefined ? element("m:mr", cells) : withChildren(own, cells);
  });
}

/**
 * Merges one slot.
 * @param before - Original slot, absent for a new one.
 * @param after - Encoded slot.
 * @param scope - How its text is read.
 * @param state - Merge bookkeeping.
 * @param format - Formatting for content of an originally empty slot.
 * @returns The original slot when its content reads the same, otherwise the merged one.
 */
export function mergeSlot(before: OmmlElement | undefined, after: OmmlElement, scope: DecodeScope, state: MergeState, format: InheritedFormat | undefined): OmmlElement {
  if (before === undefined) return adoptSlot(after, scope, [], state, format);
  const base = slotTokens(before, scope), edited = slotTokens(after, scope);
  if (slotKey(before, scope) === slotKey(after, scope)) return before;
  const tokens = scope.alignment === true ? mergeRow(base, edited, state, format) : mergeTokens(base, edited, state, format);
  const { opening, closing } = slotProperties(before);
  return withChildren(before, [...opening, ...rebuildNodes(tokens), ...closing]);
}

/**
 * Merges an equation-array row; its number keeps the way it was written.
 * @param base - Original tokens.
 * @param edited - Encoded tokens.
 * @param state - Merge bookkeeping.
 * @param format - Formatting for content of an originally empty row.
 * @returns Merged tokens.
 */
function mergeRow(base: readonly OmmlToken[], edited: readonly OmmlToken[], state: MergeState, format: InheritedFormat | undefined): readonly OmmlToken[] {
  const own = splitNumber(base), next = splitNumber(edited);
  const formula = mergeTokens(own.formula, next.formula, state, format);
  if (next.number === undefined || own.number === undefined) return [...formula, ...next.number ?? []];
  const text = numberText(next.number.slice(1));
  if (numberText(own.number.slice(1)) === text) return [...formula, ...own.number];
  const merged = mergeNumber(own.number, next.number, state, formatOf(visibleTokens(own.number)[1]) ?? format);
  return [...formula, ...numberText(merged.slice(1)) === text ? merged : next.number];
}

/**
 * Changes the number inside the brackets it already has.
 * @param base - Original tokens from `#` on.
 * @param edited - Encoded tokens from `#` on.
 * @param state - Merge bookkeeping.
 * @param format - Formatting of the original number.
 * @returns Number tokens; the caller verifies their text.
 */
function mergeNumber(base: readonly OmmlToken[], edited: readonly OmmlToken[], state: MergeState, format: InheritedFormat | undefined): readonly OmmlToken[] {
  const bracket = (tokens: readonly OmmlToken[]): OmmlToken | undefined => visibleTokens(tokens).find(token => token.node !== undefined && tagOf(token.node) === "m:d");
  const own = bracket(base), next = bracket(edited);
  const content = own === undefined ? undefined : child(own.node!, "m:e"), changed = next === undefined ? undefined : child(next.node!, "m:e");
  if (own === undefined || content === undefined || changed === undefined) return mergeTokens(base, edited, state, format);
  const slot = mergeSlot(content, changed, {}, state, format);
  return base.map(token => token === own ? { ...own, node: withChildren(own.node!, childrenOf(own.node!).map(item => item === content ? slot : item)) } : token);
}

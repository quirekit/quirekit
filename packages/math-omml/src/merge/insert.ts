import { decodeStructure, slotTokens } from "../decode/decode";
import { childrenOf, tagOf } from "../decode/nodes";
import { visibleTokens } from "../tokens/tokenize";
import type { DecodeScope, OmmlTextHolder, OmmlToken } from "../tokens/types";
import type { OmmlElement } from "../types";
import { withChildren } from "../xml/build";
import { alignKeys } from "./align";
import { cleanCopy } from "./clean";
import { inheritFormat, type InheritedFormat } from "./format";
import { rebuildNodes } from "./rebuild";
import { isProperties, slotScope, structureSlots } from "./slots";
import type { Donor, MergeState } from "./types";

/**
 * Identifies a token by what LaTeX shows of it.
 * @param token - Visible token.
 * @returns Comparison key.
 */
export function tokenKey(token: OmmlToken): string {
  return `${token.kind} ${token.font} ${token.latex}`;
}

/**
 * Lists removed tokens and everything inside removed structures.
 * @param tokens - Removed tokens.
 * @param owners - Structures around them.
 * @returns Reusable tokens in reading order.
 */
export function donorsOf(tokens: readonly OmmlToken[], owners: readonly OmmlToken[] = []): readonly Donor[] {
  return tokens.flatMap(token => [{ token, owners }, ...(token.kind === "structure" && token.holder === undefined && token.node !== undefined
    ? structureSlots(token.node).flatMap(({ slot, scope }) => donorsOf(visibleTokens(slotTokens(slot, scope)), [...owners, token])) : [])]);
}

/**
 * Writes new content from the encoded edit, reusing removed and moved originals.
 * @param inserted - Encoded tokens without an original at this place.
 * @param removed - Removed tokens at this place, whose structures may have been edited in place.
 * @param donors - Reusable tokens.
 * @param state - Merge bookkeeping.
 * @param format - Formatting to continue.
 * @param path - Wrappers around the content; the encoded ones when absent.
 * @returns Tokens that read like `inserted`.
 */
export function insertTokens(
  inserted: readonly OmmlToken[], removed: readonly OmmlToken[], donors: readonly Donor[], state: MergeState, format: InheritedFormat | undefined, path?: readonly OmmlElement[]
): readonly OmmlToken[] {
  if (inserted.length === 0) return [];
  const same = alignKeys(donors.map(donor => tokenKey(donor.token)), inserted.map(tokenKey));
  const structures = removed.filter(token => token.kind === "structure" && token.holder === undefined && !state.used.has(token));
  // Structures edited in place are claimed first, so that loose characters do not take content out of them.
  const merged = inserted.map((token, index) => {
    if (token.kind !== "structure" || (same[index]! >= 0) || state.structure(tokenKey(token)) !== undefined) return undefined;
    for (let next = 0; next < structures.length; next++) {
      const node = state.mergeStructure(structures[next]!.node!, token.node!, format);
      if (node === undefined) continue;
      state.used.add(structures[next]!);
      structures.splice(0, next + 1);
      return node;
    }
    return undefined;
  });
  return inserted.map((token, index): OmmlToken => {
    const place = path ?? token.path;
    const node = merged[index];
    if (node !== undefined) return { ...token, node, path: place };
    const donor = donors[same[index]!];
    if (donor !== undefined) return withPath(reuse(donor, state), place);
    const original = token.kind === "structure" ? state.structure(tokenKey(token)) : undefined;
    if (original !== undefined) return withPath(copyToken(original), place);
    if (token.holder !== undefined) return { ...token, holder: newHolder(token.holder, format, token.font), path: place };
    return { ...token, node: adoptStructure(token.node!, donors, state, format), path: place };
  });
}

/**
 * Places a token inside wrappers; one that already has them stays the same object, so its run can be written back whole.
 * @param token - Token to place.
 * @param path - Wrappers around it.
 * @returns Token with the wrappers.
 */
function withPath(token: OmmlToken, path: readonly OmmlElement[]): OmmlToken {
  return token.path.length === path.length && token.path.every((item, index) => item === path[index]) ? token : { ...token, path };
}

/**
 * Moves a removed token to its new place, or copies it when it or its content already moved.
 * @param donor - Removed token.
 * @param state - Merge bookkeeping.
 * @returns Token to place.
 */
function reuse(donor: Donor, state: MergeState): OmmlToken {
  const { token, owners } = donor;
  if (state.used.has(token) || owners.some(owner => state.used.has(owner))) return copyToken(token);
  state.used.add(token);
  return token;
}

/**
 * Copies a token without the records that must stay unique.
 * @param token - Original token.
 * @returns Copy.
 */
function copyToken(token: OmmlToken): OmmlToken {
  const { holder, node } = token;
  if (holder !== undefined) {
    const properties = cleanCopy(holder.properties.filter(item => holder.inner === undefined || tagOf(item) !== "w:rPr").concat(holder.inner?.properties ?? []));
    return { ...token, holder: { tag: holder.tag, properties: properties as readonly OmmlElement[] } };
  }
  return node === undefined ? token : { ...token, node: cleanCopy([node])[0] as OmmlElement };
}

/**
 * Creates the run of new text.
 * @param holder - Encoded run.
 * @param format - Formatting to continue.
 * @param font - Font command of the text.
 * @returns Run without an original.
 */
function newHolder(holder: OmmlTextHolder, format: InheritedFormat | undefined, font: string): OmmlTextHolder {
  return { tag: holder.tag, properties: holder.properties.map(item => tagOf(item) === "w:rPr" ? inheritFormat(item, format, font) : item) };
}

/**
 * Writes a new structure whose slots may hold removed or moved content.
 * @param node - Encoded structure.
 * @param donors - Reusable tokens.
 * @param state - Merge bookkeeping.
 * @param format - Formatting to continue.
 * @returns Structure that reads like `node`.
 */
function adoptStructure(node: OmmlElement, donors: readonly Donor[], state: MergeState, format: InheritedFormat | undefined): OmmlElement {
  const tag = tagOf(node)!;
  const adopted = withChildren(node, childrenOf(node).map((item) => {
    const part = item as OmmlElement, name = tagOf(item);
    if (name === undefined) return item;
    if (isProperties(part)) return formatControl(part, format);
    if (name === "m:mr") return adoptStructure(part, donors, state, format);
    return adoptSlot(part, slotScope(tag, name), donors, state, format);
  }));
  return tag === "m:mr" || decodeStructure(adopted) === decodeStructure(node) ? adopted : node;
}

/**
 * Writes a new slot whose content may be removed or moved content.
 * @param slot - Encoded slot.
 * @param scope - How its text is read.
 * @param donors - Reusable tokens.
 * @param state - Merge bookkeeping.
 * @param format - Formatting to continue.
 * @returns Slot that reads like `slot`.
 */
export function adoptSlot(slot: OmmlElement, scope: DecodeScope, donors: readonly Donor[], state: MergeState, format: InheritedFormat | undefined): OmmlElement {
  return withChildren(slot, rebuildNodes(insertTokens(slotTokens(slot, scope), [], donors, state, format)));
}

/**
 * Applies inherited formatting to the control characters of a new structure.
 * @param container - Encoded property container.
 * @param format - Formatting to continue.
 * @returns Container with formatted `m:ctrlPr`.
 */
function formatControl(container: OmmlElement, format: InheritedFormat | undefined): OmmlElement {
  if (format === undefined) return container;
  return withChildren(container, childrenOf(container).map(item => tagOf(item) !== "m:ctrlPr" ? item
    : withChildren(item as OmmlElement, childrenOf(item).map(part => tagOf(part) === "w:rPr" ? inheritFormat(part as OmmlElement, format) : part))));
}

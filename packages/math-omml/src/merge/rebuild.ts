import { childrenOf } from "../decode/nodes";
import { withWrapperContent, wrapperContent } from "../tokens/classify";
import type { OmmlTextHolder, OmmlToken } from "../tokens/types";
import type { OmmlElement, OmmlNode } from "../types";
import { element, textElement, withChildren } from "../xml/build";

/**
 * Writes tokens back as slot children. Runs and wrappers whose tokens are all in place are returned as they were.
 * @param tokens - Tokens in their new order.
 * @returns Slot children.
 */
export function rebuildNodes(tokens: readonly OmmlToken[]): readonly OmmlNode[] {
  return rebuildLevel(tokens, 0);
}

/**
 * Writes the tokens of one wrapper level.
 * @param tokens - Consecutive tokens that share the outer wrappers.
 * @param depth - Number of wrappers already open.
 * @returns Children of that level.
 */
function rebuildLevel(tokens: readonly OmmlToken[], depth: number): readonly OmmlNode[] {
  const out: OmmlNode[] = [];
  for (let start = 0; start < tokens.length;) {
    const token = tokens[start]!, wrapper = token.path[depth];
    let end = start + 1;
    if (wrapper !== undefined) {
      while (end < tokens.length && tokens[end]!.path[depth] === wrapper) end++;
      out.push(rebuildWrapper(wrapper, rebuildLevel(tokens.slice(start, end), depth + 1)));
    } else if (token.holder !== undefined) {
      const run = token.holder;
      while (end < tokens.length && tokens[end]!.path.length === depth && sharesRun(run, tokens[end]!.holder)) end++;
      out.push(rebuildRun(tokens.slice(start, end)));
    } else out.push(token.node!);
    start = end;
  }
  return out;
}

/**
 * Reports whether neighbouring run content belongs in one run.
 * @param first - Owner of the first token.
 * @param next - Owner of a following token.
 * @returns Whether both came from one run, or were created with equal properties.
 */
function sharesRun(first: OmmlTextHolder, next: OmmlTextHolder | undefined): boolean {
  if (next === undefined) return false;
  if (first === next) return true;
  if (first.record !== undefined || next.record !== undefined) return first.record === next.record;
  return first.tag === next.tag && first.inner === next.inner && JSON.stringify(first.properties) === JSON.stringify(next.properties);
}

/**
 * Closes a transparent wrapper around its new content.
 * @param wrapper - Original wrapper.
 * @param content - New children.
 * @returns The original element when nothing changed.
 */
function rebuildWrapper(wrapper: OmmlElement, content: readonly OmmlNode[]): OmmlElement {
  const before = wrapperContent(wrapper)!;
  return before.length === content.length && before.every((item, index) => item === content[index]) ? wrapper : withWrapperContent(wrapper, content);
}

/**
 * Writes the tokens of one run.
 * @param tokens - Tokens that share a run.
 * @returns Run element.
 */
function rebuildRun(tokens: readonly OmmlToken[]): OmmlElement {
  const { record, tag, properties } = tokens[0]!.holder!;
  if (record !== undefined && record.tokens.length === tokens.length && record.tokens.every((item, index) => item === tokens[index])) return record.node;
  const content: OmmlNode[] = [...properties];
  for (let start = 0; start < tokens.length;) {
    const inner = tokens[start]!.holder!.inner;
    let end = start + 1;
    while (end < tokens.length && tokens[end]!.holder!.inner?.node === inner?.node) end++;
    const parts = rebuildParts(tokens.slice(start, end));
    content.push(...inner === undefined ? parts : [withChildren(inner.node, [...inner.properties, ...parts])]);
    start = end;
  }
  return record === undefined ? element(tag, content) : withChildren(record.node, content);
}

/**
 * Writes characters as text elements and other parts as they were.
 * @param tokens - Tokens of one run part.
 * @returns Run children.
 */
function rebuildParts(tokens: readonly OmmlToken[]): readonly OmmlNode[] {
  const parts: OmmlNode[] = [];
  for (let start = 0; start < tokens.length;) {
    const { text, textTag, node } = tokens[start]!;
    let end = start + 1;
    if (text === undefined) parts.push(node!);
    else {
      while (end < tokens.length && tokens[end]!.text !== undefined && tokens[end]!.textTag === textTag) end++;
      parts.push(textElement(textTag!, tokens.slice(start, end).map(item => item.text).join("")));
    }
    start = end;
  }
  return parts;
}

/**
 * Reads the property children that open and close a slot.
 * @param slot - Slot element.
 * @returns `m:argPr` before the content and `m:ctrlPr` after it.
 */
export function slotProperties(slot: OmmlElement): { readonly opening: readonly OmmlNode[]; readonly closing: readonly OmmlNode[] } {
  const children = childrenOf(slot);
  return { opening: children.filter(item => "m:argPr" in item), closing: children.filter(item => "m:ctrlPr" in item) };
}

import type { OmmlElement } from "../types";
import { tagOf } from "../decode/nodes";
import { isMark, isStructure, wrapperContent } from "./classify";
import { objectLatex } from "./object";
import { isTextFont, runTokens } from "./run";
import type { DecodeScope, OmmlChildren, OmmlToken, StructureDecoder } from "./types";

/**
 * Flattens slot content into tokens, looking through transparent wrappers.
 * @param children - Slot children; its own `m:argPr` and `m:ctrlPr` are skipped.
 * @param scope - Decoding switches.
 * @param decode - Structure decoder.
 * @returns Tokens in document order.
 */
export function tokenize(children: OmmlChildren, scope: DecodeScope, decode: StructureDecoder): readonly OmmlToken[] {
  const tokens: OmmlToken[] = [];
  /**
   * Appends the tokens of sibling nodes.
   * @param nodes - Sibling nodes.
   * @param path - Wrappers around them.
   */
  const visit = (nodes: OmmlChildren, path: readonly OmmlElement[]): void => {
    for (const item of nodes) {
      const tag = tagOf(item);
      if (tag === undefined || tag === "m:ctrlPr" || tag === "m:argPr") continue;
      const node = item as OmmlElement;
      if (tag === "m:r" || tag === "w:r") { tokens.push(...runTokens(node, path, scope)); continue; }
      const content = wrapperContent(node);
      if (content !== undefined) {
        const before = tokens.length;
        visit(content, [...path, node]);
        // An empty wrapper would vanish from the flat sequence, so it stands for itself.
        if (tokens.length === before) tokens.push({ kind: "mark", latex: "", font: "", node, path });
        continue;
      }
      if (isMark(tag)) tokens.push({ kind: "mark", latex: "", font: "", node, path });
      else tokens.push({ kind: "structure", latex: isStructure(tag) ? decode(node) : objectLatex(node), font: "", node, path });
    }
  };
  visit(children, []);
  return tokens;
}

/**
 * Writes tokens as LaTeX; neighbouring characters of one font share its command.
 * @param tokens - Slot tokens.
 * @returns LaTeX source.
 */
export function joinTokens(tokens: readonly OmmlToken[]): string {
  let out = "", font = "", body = "";
  /** Closes the current font group. */
  const flush = (): void => {
    // Text mode collapses repeated spaces, so further ones are written as ties.
    if (font !== "") out += `\\${font}{${isTextFont(font) ? body.replace(/ {2,}/gu, spaces => ` ${"~".repeat(spaces.length - 1)}`) : body}}`;
    font = "";
    body = "";
  };
  for (const token of tokens) {
    if (token.kind === "mark") continue;
    if (token.font !== font) flush();
    font = token.font;
    if (font === "") out += token.latex; else body += token.latex;
  }
  flush();
  return out;
}

/**
 * Lists the tokens that take a place in the formula.
 * @param tokens - Slot tokens.
 * @returns Characters and structures.
 */
export function visibleTokens(tokens: readonly OmmlToken[]): readonly OmmlToken[] {
  return tokens.filter(token => token.kind !== "mark");
}

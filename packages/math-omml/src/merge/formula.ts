import { decodeFormula, decodeSlot, formulasOf, slotTokens } from "../decode/decode";
import { child, childrenOf, slotsOf, tagOf, valueOf } from "../decode/nodes";
import { objectPlaceholder } from "../tokens/object";
import { visibleTokens } from "../tokens/tokenize";
import type { OmmlToken } from "../tokens/types";
import type { OmmlElement, OmmlNode } from "../types";
import { element, property, withChildren } from "../xml/build";
import { tokenKey } from "./insert";
import { restoreRanges } from "./ranges";
import { rebuildNodes } from "./rebuild";
import { structureSlots } from "./slots";
import { mergeSlot, mergeSlotList, mergeStructure } from "./structure";
import { mergeTokens } from "./tokens";
import type { MergeState } from "./types";

/**
 * Starts the bookkeeping of one merge.
 * @param formulas - Original `m:oMath` elements.
 * @returns State with an index of the original structures that is built on first use.
 */
function mergeState(formulas: readonly OmmlElement[]): MergeState {
  let index: Map<string, OmmlToken> | undefined;
  const collect = (tokens: readonly OmmlToken[], found: Map<string, OmmlToken>): void => {
    for (const token of tokens) {
      if (token.kind !== "structure" || token.node === undefined) continue;
      if (!found.has(tokenKey(token))) found.set(tokenKey(token), token);
      if (token.holder === undefined) for (const { slot, scope } of structureSlots(token.node)) collect(slotTokens(slot, scope), found);
    }
  };
  const state: MergeState = {
    used: new Set(),
    mergeStructure: (before, after, format) => mergeStructure(before, after, state, format),
    structure: (key) => {
      if (index === undefined) {
        index = new Map();
        for (const formula of formulas) collect(slotTokens(formula), index);
      }
      return index.get(key);
    }
  };
  return state;
}

/** `array` column of an edited multi-line formula → paragraph alignment. */
const alignments: Readonly<Record<string, string>> = { left: "left", right: "right", center: "center" };

/**
 * Reads the rows of the one-column array that stands for several formulas in one paragraph.
 * @param formula - Encoded `m:oMath`.
 * @returns Row cells and column alignment, or undefined when the edit is no longer such an array.
 */
function lineArray(formula: OmmlElement): { readonly cells: readonly OmmlElement[]; readonly align: string } | undefined {
  const tokens = visibleTokens(slotTokens(formula));
  const node = tokens.length === 1 ? tokens[0]!.node : undefined;
  if (node === undefined || tagOf(node) !== "m:m") return undefined;
  const rows = slotsOf(node, "m:mr").map(row => slotsOf(row, "m:e"));
  if (rows.some(cells => cells.length !== 1)) return undefined;
  const column = child(child(child(child(node, "m:mPr"), "m:mcs"), "m:mc"), "m:mcPr");
  return { cells: rows.map(cells => cells[0]!), align: valueOf(child(column, "m:mcJc")) ?? "center" };
}

/** Run that ends one line of a multi-line formula paragraph. */
const lineEnd = element("m:r", [element("w:br")]);

/**
 * Ends every line but the last with a break, as Word writes several formulas in one paragraph.
 * @param lines - Merged `m:oMath` elements.
 * @returns Lines with breaks.
 */
function breakLines(lines: readonly OmmlElement[]): readonly OmmlElement[] {
  return lines.map((line, index) => {
    if (index === lines.length - 1 || slotTokens(line).some(token => token.node !== undefined && tagOf(token.node) === "w:br")) return line;
    return withChildren(line, [...childrenOf(line), lineEnd]);
  });
}

/**
 * Merges several formulas of one paragraph with the edited rows.
 * @param base - Original `m:oMathPara`.
 * @param formulas - Its formulas.
 * @param edited - Encoded `m:oMath`.
 * @param state - Merge bookkeeping.
 * @returns Paragraph, or undefined when the edit no longer reads as separate lines.
 */
function mergeLines(base: OmmlElement, formulas: readonly OmmlElement[], edited: OmmlElement, state: MergeState): OmmlElement | undefined {
  const array = lineArray(edited);
  if (array === undefined || array.cells.length < 2) return undefined;
  const cells = array.cells.map(cell => element("m:oMath", childrenOf(cell)));
  const lines = breakLines(mergeSlotList(formulas, cells, {}, state, undefined));
  if (lines.some((line, index) => decodeSlot(line) !== decodeSlot(cells[index]))) return undefined;
  const properties = child(base, "m:oMathParaPr"), current = valueOf(child(properties, "m:jc"));
  const shown = current === "center" || current === "right" ? current : "left";
  return element("m:oMathPara", [
    ...array.align === shown ? properties === undefined ? [] : [properties] : [element("m:oMathParaPr", [property("m:jc", alignments[array.align] ?? "left")])],
    ...childrenOf(base).filter(item => tagOf(item) !== undefined && tagOf(item) !== "m:oMathParaPr" && tagOf(item) !== "m:oMath"),
    ...lines
  ]);
}

/**
 * Removes stand-ins of kept objects that the original no longer has.
 * @param nodes - Merged nodes.
 * @returns Nodes without stand-ins; unchanged nodes are shared.
 */
function dropPlaceholders(nodes: readonly OmmlNode[]): readonly OmmlNode[] {
  return nodes.flatMap((node): readonly OmmlNode[] => {
    const tag = tagOf(node);
    if (tag === undefined) return [node];
    if (tag === objectPlaceholder) return [];
    const children = childrenOf(node), kept = dropPlaceholders(children);
    return [kept.length === children.length && kept.every((item, index) => item === children[index]) ? node : withChildren(node as OmmlElement, kept)];
  });
}

/**
 * Applies an edit to a Word formula, keeping every detail of the parts that still read the same.
 * @param base - Original `m:oMath` or `m:oMathPara`.
 * @param edited - Edit encoded with object stand-ins, in the wanted container.
 * @returns Formula that reads like `edited`, and whether an object could not be found again.
 */
export function mergeFormula(base: OmmlElement, edited: OmmlElement): { readonly element: OmmlElement; readonly missingObject: boolean } {
  const formulas = formulasOf(base), display = "m:oMathPara" in edited, next = formulasOf(edited)[0]!;
  const finish = (result: OmmlElement): { readonly element: OmmlElement; readonly missingObject: boolean } => {
    const [cleaned] = dropPlaceholders([result]);
    return { element: cleaned as OmmlElement, missingObject: cleaned !== result };
  };
  if (display === "m:oMathPara" in base && decodeFormula(base) === decodeFormula(edited)) return { element: base, missingObject: false };
  if (formulas.length > 1 && display) {
    const lines = mergeLines(base, formulas, next, mergeState(formulas));
    if (lines !== undefined) return finish(lines);
  }
  const state = mergeState(formulas), before = formulas.flatMap(formula => childrenOf(formula));
  const merged = formulas.length === 1 ? mergeSlot(formulas[0], next, {}, state, undefined)
    : element("m:oMath", rebuildNodes(mergeTokens(formulas.flatMap(formula => slotTokens(formula)), slotTokens(next), state)));
  // The merge must never change what the author wrote; an unexpected difference falls back to the plain encoding.
  const accepted = decodeSlot(merged) === decodeSlot(next) ? merged : next;
  const formula = withChildren(accepted, restoreRanges(before, childrenOf(accepted)));
  if (!display) return finish(formula);
  if (!("m:oMathPara" in base)) return finish(element("m:oMathPara", [formula]));
  const others = childrenOf(base).filter(item => tagOf(item) !== undefined && tagOf(item) !== "m:oMath");
  return finish(withChildren(base, [...others, formula]));
}

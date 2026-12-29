import { tokenize, joinTokens, visibleTokens } from "../tokens/tokenize";
import type { DecodeScope, OmmlToken } from "../tokens/types";
import type { OmmlElement, OmmlNode } from "../types";
import type { DecodeContext } from "./context";
import { decodeEquationArray, decodeMatrix, equationRow, joinRows } from "./arrays";
import { decodeBorderBox, decodeFraction, decodePhantom, decodePrescript, decodeRadical, decodeScripts } from "./basic";
import { decodeDelimiter } from "./delimiter";
import { decodeFunction, decodeNary } from "./named";
import { child, childrenOf, elementsOf, slotsOf, tagOf } from "./nodes";
import { decodeAccent, decodeBar, decodeGroupCharacter, decodeLimit } from "./over-under";

/** Slot decoders handed to structure modules. */
const ctx: DecodeContext = { tokens: slotTokens, slot: decodeSlot, group };

/** Structure → LaTeX; formula elements are never changed in place. */
const decoded = new WeakMap<object, string>();

/**
 * Flattens the content of one slot.
 * @param node - Slot element such as `m:e`, or `m:oMath`.
 * @param scope - Decoding switches.
 * @returns Tokens in document order.
 */
export function slotTokens(node: OmmlNode | undefined, scope: DecodeScope = {}): readonly OmmlToken[] {
  return node === undefined ? [] : tokenize(childrenOf(node), scope, decodeStructure);
}

/**
 * Decodes the content of one slot.
 * @param node - Slot element such as `m:e`, or `m:oMath`.
 * @param scope - Decoding switches.
 * @returns LaTeX source.
 */
export function decodeSlot(node: OmmlNode | undefined, scope?: DecodeScope): string {
  return joinTokens(slotTokens(node, scope));
}

/**
 * Decodes one slot as a braced group.
 * @param node - Slot element.
 * @param scope - Decoding switches.
 * @returns `{…}`.
 */
function group(node: OmmlNode | undefined, scope?: DecodeScope): string {
  return `{${decodeSlot(node, scope)}}`;
}

/**
 * Decodes one structure.
 * @param node - Structure element.
 * @returns LaTeX source.
 */
export function decodeStructure(node: OmmlElement): string {
  let latex = decoded.get(node);
  if (latex === undefined) decoded.set(node, latex = readStructure(node));
  return latex;
}

/**
 * Decodes one structure by its tag.
 * @param node - Structure element.
 * @returns LaTeX source.
 */
function readStructure(node: OmmlElement): string {
  const tag = tagOf(node)!;
  switch (tag) {
    case "m:f": return decodeFraction(node, ctx);
    case "m:rad": return decodeRadical(node, ctx);
    case "m:sPre": return decodePrescript(node, ctx);
    case "m:nary": return decodeNary(node, ctx);
    case "m:d": return decodeDelimiter(node, ctx);
    case "m:func": return decodeFunction(node, ctx);
    case "m:limLow": case "m:limUpp": return decodeLimit(node, tag, ctx);
    case "m:acc": return decodeAccent(node, ctx);
    case "m:bar": return decodeBar(node, ctx);
    case "m:groupChr": return decodeGroupCharacter(node, ctx);
    case "m:m": return decodeMatrix(node, "matrix", ctx);
    case "m:eqArr": return decodeEquationArray(node, ctx);
    case "m:borderBox": return decodeBorderBox(node, ctx);
    case "m:phant": return decodePhantom(node, ctx);
    default: return decodeScripts(node, ctx);
  }
}

/** `m:oMathParaPr/m:jc` → column letter of the environment that holds several formulas. */
const paragraphColumns: Readonly<Record<string, string>> = { center: "c", right: "r" };

/**
 * Lists the formulas of a display paragraph.
 * @param element - `m:oMath` or `m:oMathPara`.
 * @returns `m:oMath` elements in order.
 */
export function formulasOf(element: OmmlElement): readonly OmmlElement[] {
  return "m:oMathPara" in element ? slotsOf(element, "m:oMath") : [element];
}

/**
 * Decodes one formula. Several formulas in one display paragraph become the rows of a one-column array.
 * @param element - `m:oMath` or `m:oMathPara`.
 * @returns LaTeX source.
 */
export function decodeFormula(element: OmmlElement): string {
  const formulas = formulasOf(element);
  if (formulas.length > 1) {
    const jc = child(child(element, "m:oMathParaPr"), "m:jc");
    const column = paragraphColumns[(jc?.[":@"] as Record<string, string> | undefined)?.["@_m:val"] ?? ""] ?? "l";
    return `\\begin{array}{${column}}${joinRows(formulas.map(item => decodeSlot(item)))}\\end{array}`;
  }
  // A numbered equation is a one-row array in Word; LaTeX writes the number behind the formula.
  const only = visibleTokens(slotTokens(formulas[0]));
  if (only.length === 1 && only[0]!.node !== undefined && tagOf(only[0]!.node) === "m:eqArr") {
    const rows = elementsOf(only[0]!.node).filter(item => tagOf(item) === "m:e");
    const row = rows.length === 1 ? equationRow(rows[0]!, ctx) : undefined;
    if (row !== undefined && row.number !== undefined && row.alignments === 0) return row.latex;
  }
  return decodeSlot(formulas[0]);
}

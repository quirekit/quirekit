import { generateStringWithSequence, sequenceNodeType, unquoteSheetName, type ISequenceNode, type LexerTreeBuilder } from "@univerjs/engine-formula";
import { formatWorkbookSpillReferences, WorkbookError } from "@quirekit/workbook";
import type { UniverFormulaReference } from "./types";

/** @param lexer - Formula parser for the calculation session or paste operation.
 * @param formula - Original cell formula. @param rows - Vertical offset. @param columns - Horizontal offset.
 * @returns The translated formula with spill references restored to worksheet syntax. */
export function translateUniverFormula(lexer: LexerTreeBuilder, formula: string, rows: number, columns: number): string {
  const projected = formatWorkbookSpillReferences(formula, "function").formula;
  return formatWorkbookSpillReferences(lexer.moveFormulaRefOffset(projected, columns, rows), "postfix").formula;
}

const qualifier = "(?:'(?:''|[^'])*'|[^'!]+)!";
const endpoint = "(?:\\$?[A-Za-z]{1,3}\\$?[1-9]\\d{0,6}|\\$?[A-Za-z]{1,3}|\\$?[1-9]\\d{0,6})";
const rangeToken = new RegExp(`^(${qualifier})?(${endpoint})(?:(\\s*:\\s*)(${qualifier})?(${endpoint}))?$`, "u");

/** @returns Failure for references whose coordinates cannot be safely located. */
export function unsupportedReference(): WorkbookError {
  return new WorkbookError("command-unavailable", "This edit contains a formula reference that cannot be relocated. Check for external, 3-D, or structured references.");
}

/** @param prefix - Lexed sheet qualifier with trailing separator. @returns Its normalized local name. */
function sheetName(prefix: string | undefined): string | undefined {
  if (prefix === undefined) return undefined;
  const value = prefix.slice(0, -1);
  const name = value.startsWith("'") ? unquoteSheetName(value.slice(1, -1)) : value;
  if (/[\[\]:]/u.test(name)) throw unsupportedReference();
  return name.toUpperCase();
}

/** @param text - One reference or one contiguous range. @returns Its original notation and normalized sheet names. */
function readReference(text: string): UniverFormulaReference {
  const match = rangeToken.exec(text.trim());
  if (!match) throw unsupportedReference();
  const [, prefix, first, separator, secondPrefix, second] = match;
  return {
    text, prefix: prefix ?? "", first: first!, sheet: sheetName(prefix),
    separator: separator ?? "", secondPrefix: secondPrefix ?? "", second, secondSheet: sheetName(secondPrefix)
  };
}

/** @param node - Formula token. @returns Whether it is an explicit reference recognized by Univer. */
function isReference(node: string | ISequenceNode | undefined): node is ISequenceNode & { nodeType: sequenceNodeType.REFERENCE } {
  return typeof node === "object" && node.nodeType === sequenceNodeType.REFERENCE;
}

/** @param lexer - Installed Univer lexer. @param formula - Authored formula source.
 * @param rewrite - Operation on one parsed reference. @returns Formula with its non-reference text intact. */
export function mapUniverReferences(lexer: LexerTreeBuilder, formula: string, rewrite: (reference: UniverFormulaReference) => string): string {
  const projected = formatWorkbookSpillReferences(formula, "function").formula;
  const nodes = lexer.sequenceNodesBuilder(projected);
  if (!nodes || "=" + generateStringWithSequence(nodes) !== projected) throw unsupportedReference();
  let output = "=";
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index]!;
    if (isReference(node)) {
      // Space around a range colon can cause Univer to emit the endpoints as separate tokens.
      let next = index + 1, separator = "";
      while (typeof nodes[next] === "string" && /^[\s:]+$/u.test(nodes[next] as string)) separator += nodes[next++];
      const following = nodes[next];
      if (/^\s*:\s*$/u.test(separator) && isReference(following)) {
        output += rewrite(readReference(node.token + separator + following.token));
        index = next;
      } else output += rewrite(readReference(node.token));
      continue;
    }
    const raw = typeof node === "string" ? node : node.token;
    if ((typeof node === "string" || node.nodeType !== sequenceNodeType.STRING && node.nodeType !== sequenceNodeType.ARRAY)
      && (/[\[\]]/u.test(raw) || raw.trim() === ":")) throw unsupportedReference();
    output += raw;
  }
  if (output === projected) return formula;
  return formatWorkbookSpillReferences(output, "postfix").formula;
}

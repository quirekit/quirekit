import { parseWorkbookRange } from "../model/range";
import { scanWorkbookFormula, workbookFormulaFunctionName } from "./tokens";
import type { WorkbookFormulaToken } from "./types";

const cellAddress = /^\$?[A-Z]{1,3}\$?[1-9]\d{0,6}$/iu;
const localSheet = /^'(?:[^'\[\]:]|'')+'$/u;
const nativeName = "_xlfn.ANCHORARRAY";

/** @param token - Possible worksheet qualifier. @returns Whether it can name a single local sheet. */
function localQualifier(token: WorkbookFormulaToken | undefined): boolean {
  return token?.kind === "word" || token?.kind === "opaque" && localSheet.test(token.text);
}

/** @param formula - Original formula or definition. @param tokens - Its lexical spans.
 * @param index - Start of one possible reference. @returns Local single-cell operands and their boundaries. */
function readAnchor(formula: string, tokens: readonly WorkbookFormulaToken[], index: number) {
  const first = tokens[index], previous = tokens[index - 1];
  if (!first || previous?.text === "!" || previous?.text === "$" || previous?.text.startsWith("[")) return;
  const start = first.start;
  let cursor = index;
  if (tokens[cursor + 1]?.text === "!") {
    if (previous?.text === ":" || !localQualifier(first)) return;
    cursor += 2;
  }
  const point = tokens[cursor]?.start;
  if (point === undefined) return;
  if (tokens[cursor]?.text === "$") cursor++;
  if (tokens[cursor]?.kind !== "word") return;
  cursor++;
  if (tokens[cursor]?.text === "$") {
    if (tokens[cursor + 1]?.kind !== "word") return;
    cursor += 2;
  }
  const end = tokens[cursor - 1]!.end;
  const address = formula.slice(point, end);
  return cellAddress.test(address) ? { start, end, address, next: cursor } : undefined;
}

/** @param address - Lexically valid single-cell address. @returns Whether it fits inside the worksheet. */
function insideWorksheet(address: string): boolean {
  try { parseWorkbookRange("formula", address); return true; }
  catch { return false; }
}

/** @param formula - Authored expression or native file expression, with or without its leading equals sign.
 * @param notation - User-facing operator or native XLSX function.
 * @returns The converted source and whether all encountered spill references were understood. */
export function formatWorkbookSpillReferences(formula: string, notation: "postfix" | "function") {
  if (!/#|ANCHORARRAY/iu.test(formula)) return { formula, complete: true };
  const tokens = [...scanWorkbookFormula(formula)];
  let result = "", offset = 0, complete = true;

  /** @param start - First UTF-16 index replaced. @param end - End of the replacement. @param value - Equivalent expression. */
  function append(start: number, end: number, value: string): void {
    result += formula.slice(offset, start) + value;
    offset = end;
  }

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    if (token.kind === "word" && workbookFormulaFunctionName(token.text) === "ANCHORARRAY"
      && tokens[index + 1]?.text === "(" && tokens[index - 1]?.text !== "!") {
      const anchor = readAnchor(formula, tokens, index + 2);
      const close = anchor && tokens[anchor.next];
      if (anchor && close?.text === ")" && insideWorksheet(anchor.address)) {
        const point = formula.slice(anchor.start, anchor.end);
        append(token.start, close.end, notation === "postfix" ? point + "#" : nativeName + "(" + point + ")");
        index = anchor.next;
      } else {
        // Deleting a source can leave a sheet-qualified error in the reference operand.
        const operand = index + 2;
        const error = localQualifier(tokens[operand]) && tokens[operand + 1]?.text === "!" ? operand + 2 : operand;
        const closing = error + 3;
        const broken = tokens[closing];
        const start = tokens[error]?.start;
        if (start !== undefined && broken?.text === ")" && formula.slice(start, broken.start).trim().toUpperCase() === "#REF!") {
          append(token.start, broken.end, "#REF!");
          index = closing;
        } else complete = false;
      }
      continue;
    }

    const anchor = readAnchor(formula, tokens, index);
    const hash = anchor && tokens[anchor.next];
    if (anchor && hash?.text === "#" && insideWorksheet(anchor.address)) {
      const after = tokens[anchor.next + 1];
      if (after?.kind === "word" && after.start === hash.end) continue;
      if (notation === "function") append(anchor.start, hash.end, nativeName + "(" + formula.slice(anchor.start, anchor.end) + ")");
      index = anchor.next;
    } else if (token.text === "#" && tokens[index - 1]?.kind === "word") {
      complete = false;
    }
  }
  return { formula: offset ? result + formula.slice(offset) : formula, complete };
}

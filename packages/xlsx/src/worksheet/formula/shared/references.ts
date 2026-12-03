import { formatWorkbookColumn, parseWorkbookColumn, scanWorkbookFormula, workbookColumns, workbookRows,
  type WorkbookFormulaToken } from "@quirekit/workbook";
import type { XlsxFormulaAxis, XlsxFormulaEndpoint } from "./types";

/** @param token - Row digits in a cell or whole-row range. @param absolute - Whether the row was anchored.
 * @returns A row inside the Excel grid. */
function readRow(token: string, absolute: boolean): XlsxFormulaAxis | undefined {
  if (!/^[1-9]\d{0,6}$/u.test(token)) return;
  const index = Number(token) - 1;
  return index < workbookRows ? { index, absolute } : undefined;
}

/** @param tokens - Source formula tokens. @param index - Possible start of an A1 endpoint.
 * @returns Valid worksheet axes and the exact bounds of their spelling. */
function readEndpoint(tokens: readonly WorkbookFormulaToken[], index: number): XlsxFormulaEndpoint | undefined {
  const first = tokens[index];
  if (!first) return;
  const absolute = first.text === "$";
  const wordIndex = index + Number(absolute);
  const token = tokens[wordIndex];
  if (token?.kind !== "word" || absolute && first.end !== token.start) return;

  const start = first.start;
  const onlyRow = readRow(token.text, absolute);
  if (onlyRow) return { start, end: token.end, next: wordIndex + 1, row: onlyRow };
  const match = /^([A-Z]{1,3})([1-9]\d{0,6})?$/iu.exec(token.text);
  if (!match) return;
  let column: XlsxFormulaAxis;
  try { column = { index: parseWorkbookColumn(match[1]!), absolute }; }
  catch { return; }

  if (match[2]) {
    const row = readRow(match[2], false);
    return row && { start, end: token.end, next: wordIndex + 1, row, column };
  }
  const anchor = tokens[wordIndex + 1];
  const digits = tokens[wordIndex + 2];
  if (anchor?.text === "$" && token.end === anchor.start && digits?.kind === "word" && anchor.end === digits.start) {
    const row = readRow(digits.text, true);
    return row && { start, end: digits.end, next: wordIndex + 3, row, column };
  }
  return { start, end: token.end, next: wordIndex + 1, column };
}

/** @param endpoint - One Excel address or axis. @param rows - Relative row shift. @param columns - Relative column shift.
 * @returns Translated coordinates, or undefined for an out-of-sheet reference. */
function moveEndpoint(endpoint: XlsxFormulaEndpoint, rows: number, columns: number): string | undefined {
  let address = "";
  if (endpoint.column) {
    const index = endpoint.column.index + (endpoint.column.absolute ? 0 : columns);
    if (index < 0 || index >= workbookColumns) return;
    address = (endpoint.column.absolute ? "$" : "") + formatWorkbookColumn(index);
  }
  if (endpoint.row) {
    const index = endpoint.row.index + (endpoint.row.absolute ? 0 : rows);
    if (index < 0 || index >= workbookRows) return;
    address += (endpoint.row.absolute ? "$" : "") + (index + 1);
  }
  return address;
}

/** @param formula - Authored A1 expression from the master.
 * @returns A translator that visits only the compiled references for each shared member. */
export function compileXlsxSharedReferences(formula: string) {
  const tokens = [...scanWorkbookFormula(formula)];
  const references: { first: XlsxFormulaEndpoint; last?: XlsxFormulaEndpoint }[] = [];

  // Sheet qualifiers and opaque literals are outside the axes that change on a copy.
  for (let index = 0; index < tokens.length; index++) {
    const next = tokens[index + 1];
    if (next?.text === "!") { index++; continue; }
    if (next?.text === ":" && tokens[index + 3]?.text === "!") { index += 3; continue; }
    if (next?.text === "(" || next?.kind === "opaque" && next.text.startsWith("[")) continue;
    const first = readEndpoint(tokens, index);
    if (!first) continue;
    const other = tokens[first.next]?.text === ":" ? readEndpoint(tokens, first.next + 1) : undefined;
    const last = other && Boolean(first.row) === Boolean(other.row) && Boolean(first.column) === Boolean(other.column)
      && tokens[other.next]?.text !== "!" ? other : undefined;
    if (!last && (!first.row || !first.column)) continue;
    references.push(last ? { first, last } : { first });
    index = (last ?? first).next - 1;
  }

  /** @param rows - Member row minus master row. @param columns - Member column minus master column.
   * @returns Formula in the member's A1 coordinates. */
  return function translate(rows: number, columns: number): string {
    if ((!rows && !columns) || !references.length) return formula;
    let read = 0;
    let result = "";
    for (const { first, last } of references) {
      const left = moveEndpoint(first, rows, columns);
      const right = last && moveEndpoint(last, rows, columns);
      result += formula.slice(read, first.start);
      if (!left || last && !right) result += "#REF!";
      else result += last ? left + formula.slice(first.end, last.start) + right : left;
      read = (last ?? first).end;
    }
    return result + formula.slice(read);
  };
}

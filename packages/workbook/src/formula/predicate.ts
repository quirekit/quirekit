import { scanWorkbookFormula, workbookFormulaFunctionName } from "./tokens";
import { WorkbookError } from "../model/error";
import { formatWorkbookColumn, parseWorkbookColumn, workbookColumns, workbookRows } from "../model/range";
import type { WorkbookFormulaPlan } from "./types";

const externalFunctions = new Set([
  "CALL", "DDE", "FILTERXML", "IMAGE", "IMPORTDATA", "IMPORTFEED", "IMPORTHTML", "IMPORTRANGE", "IMPORTXML",
  "PY", "REGISTER.ID", "RTD", "STOCKHISTORY", "WEBSERVICE"
]);

/** The command can be completed by the session's calculated draft path. */
export class WorkbookPredicateCalculationRequired extends WorkbookError {
  /** Signals that a synchronous caller needs the calculated editing port. */
  constructor() { super("calculation-unavailable", "请使用计算草稿运行包含逐行公式的高级筛选。"); }
}

/** @param plan - Planned command or read at one revision. @returns Its result when no new calculation is needed. */
export function completeWorkbookFormulaPlan<Result>(plan: WorkbookFormulaPlan<Result>): Result {
  if (plan.probes.length) throw new WorkbookPredicateCalculationRequired();
  return plan.complete([]);
}

/** @param formula - Authored constraint. @returns An Excel expression for the upper-left target cell. */
export function copyWorkbookLocalPredicate(formula: string): string {
  const text = typeof formula === "string" ? formula.trim() : "";
  if (!text.startsWith("=") || !text.slice(1).trim() || text.length > 8192 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff\p{Surrogate}]/u.test(text)) {
    throw new WorkbookError("invalid-input", "Enter a condition formula starting with = and at most 8192 characters.");
  }
  const tokens = [...scanWorkbookFormula(text)];
  let depth = 0;
  for (const [index, token] of tokens.entries()) {
    const { text: part, kind } = token;
    if (part === "(") depth++;
    if (part === ")" && --depth < 0) break;
    if (kind === "opaque" && (/^[\[{]/u.test(part) || part.startsWith("'") && /[\[\]:|]/u.test(part))
      || part === "|" || part === "!" && tokens[index - 2]?.text === ":"
      || kind === "word" && tokens[index + 1]?.text === "(" && (externalFunctions.has(workbookFormulaFunctionName(part)) || part.toLowerCase().startsWith("_xll."))) {
      throw new WorkbookError("invalid-input", "Condition formulas use cells, names and functions inside this workbook.");
    }
  }
  if (depth !== 0) throw new WorkbookError("invalid-input", "Check the parentheses in the condition formula.");
  return text;
}

/** @param formula - Formula in a rule's original coordinates. @param rows - Relative row movement.
 * @param columns - Relative column movement. @returns Rebased A1 formula, preserving strings, names and absolute parts. */
export function rebaseWorkbookFormula(formula: string, rows: number, columns: number): string {
  return rows || columns ? projectReferences(formula, rows, columns, false) : formula;
}

/** @param formula - A formula evaluated only at its authored position.
 * @returns The same references expressed with absolute A1 coordinates. */
export function fixWorkbookFormulaReferences(formula: string): string {
  return projectReferences(formula, 0, 0, true);
}

/** @param formula - Original A1 expression. @param rows - Relative row offset. @param columns - Relative column offset.
 * @param absolute - Whether to fix both axes of recognized references. @returns Projected reference syntax. */
function projectReferences(formula: string, rows: number, columns: number, absolute: boolean): string {
  const tokens = [...scanWorkbookFormula(formula)];
  const endpoint = /(?:(\$?)([A-Za-z]{1,3})(?:(\$?)([1-9]\d{0,6}))?|(\$?)([1-9]\d{0,6}))/y;
  let output = "", written = 0;
  for (let index = 0; index < tokens.length; index++) {
    const { kind, start } = tokens[index]!;
    if (kind === "opaque" || tokens[index - 1]?.text === "$" && tokens[index - 1]?.end === start) continue;
    endpoint.lastIndex = start;
    const reference = endpoint.exec(formula);
    if (!reference) continue;
    const end = endpoint.lastIndex;
    let last = index;
    while (tokens[last + 1] && tokens[last + 1]!.start < end) last++;
    const next = tokens[last + 1]?.text;
    if (tokens[last]!.end !== end || next === "!" || next === "(") continue;
    const previous = tokens[index - 1]?.text === "!" ? tokens[index - 3]?.text : tokens[index - 1]?.text;
    const [raw, fixedColumn, letters, fixedPointRow, pointRow, fixedAxisRow, axisRow] = reference;
    if ((!letters || !pointRow) && previous !== ":" && next !== ":") continue;
    let column: number | undefined;
    try { if (letters) column = parseWorkbookColumn(letters); }
    catch { continue; }
    const digits = pointRow ?? axisRow;
    const row = digits === undefined ? undefined : Number(digits) - 1;
    if (row !== undefined && row >= workbookRows) continue;
    const fixedRow = fixedPointRow ?? fixedAxisRow;
    const nextRow = row === undefined || fixedRow ? row : row + rows;
    const nextColumn = column === undefined || fixedColumn ? column : column + columns;
    const invalid = nextRow !== undefined && (nextRow < 0 || nextRow >= workbookRows)
      || nextColumn !== undefined && (nextColumn < 0 || nextColumn >= workbookColumns);
    const shifted = invalid ? "#REF!" : (nextColumn === undefined ? "" : (absolute ? "$" : fixedColumn ?? "")
      + (nextColumn === column ? letters : formatWorkbookColumn(nextColumn)))
      + (nextRow === undefined ? "" : (absolute ? "$" : fixedRow ?? "") + String(nextRow + 1));
    if (shifted !== raw) {
      output += formula.slice(written, start) + shifted;
      written = end;
    }
    index = last;
  }
  return written ? output + formula.slice(written) : formula;
}

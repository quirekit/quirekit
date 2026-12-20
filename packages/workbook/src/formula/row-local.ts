import { WorkbookError } from "../model/error";
import { parseWorkbookColumn } from "../model/range";
import type { WorkbookCalculationSource, WorkbookCell, WorkbookSnapshot } from "../model/types";

const unsupported = "该工作簿无法分批重算。请检查公式是否只用同一行内的四则运算、ROUND 四舍五入、SUM 连续区域求和与本簿引用。";
// Only admit scalar operands whose worksheet and row dependencies can be proven before native evaluation.
const operand = /(?:(?:'((?:[^']|'')+)'|([\p{L}_][\p{L}\p{N}_.]*))!)?\$?([A-Za-z]{1,3})\$?([1-9]\d{0,6})|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/uy;

const call = /(ROUND|SUM)\(/iy;
const precision = /[+-]?(?:1[0-5]|[0-9])/uy;

/** @param source - Native scalar expression. @param row - Zero-based destination row.
 * @param names - Exact names of worksheets in this workbook.
 * @returns Whether every dependency fits the independent row and operand budget. */
function local(source: string, row: number, names: ReadonlySet<string>): boolean {
  if (source.length > 256 || source[0] !== "=" || source.length < 2) return false;
  let offset = 1, terms = 0;

  /** Skip spaces only at a token boundary. Adjacent references cannot imply an intersection. */
  function spaces(): void {
    while (source[offset] === " ") offset++;
  }

  /** @param symbol - Required punctuation. @returns Whether it was consumed. */
  function consume(symbol: string): boolean {
    spaces();
    if (source[offset] !== symbol) return false;
    offset++;
    return true;
  }

  /** @param match - Reference from the current token. @returns A verified column or -1 for an invalid edge. */
  function column(match: RegExpExecArray | null): number {
    if (!match?.[3] || Number(match[4]) !== row + 1) return -1;
    const sheet = match[1]?.replaceAll("''", "'") ?? match[2];
    if (sheet && !names.has(sheet)) return -1;
    try { return parseWorkbookColumn(match[3]); }
    catch { return -1; }
  }

  /** @returns Whether the next operand is a single contiguous range on one worksheet and one row. */
  function sum(): boolean {
    spaces();
    operand.lastIndex = offset;
    const first = column(operand.exec(source));
    if (first < 0) return false;
    offset = operand.lastIndex;
    if (!consume(":")) return false;
    spaces();
    operand.lastIndex = offset;
    const last = operand.exec(source);
    if (!last || last[1] || last[2]) return false;
    const end = column(last);
    if (end < 0) return false;
    offset = operand.lastIndex;
    // Charge every address, including currently empty cells that a later revision may populate.
    terms += Math.abs(end - first) + 1;
    return terms <= 32 && consume(")");
  }

  /** @param depth - Open function calls and parentheses. @returns Whether one scalar operand is valid. */
  function scalar(depth: number): boolean {
    spaces();
    if (source[offset] === "+" || source[offset] === "-") { offset++; spaces(); }
    if (consume("(")) return expression(depth + 1) && consume(")");
    call.lastIndex = offset;
    const fn = call.exec(source);
    if (fn) {
      if (depth >= 8) return false;
      offset = call.lastIndex;
      if (fn[1]!.toUpperCase() === "SUM") return sum();
      if (!expression(depth + 1) || !consume(",")) return false;
      spaces();
      precision.lastIndex = offset;
      if (!precision.test(source) || ++terms > 32) return false;
      offset = precision.lastIndex;
      return consume(")");
    }
    if (++terms > 32) return false;
    operand.lastIndex = offset;
    const token = operand.exec(source);
    if (!token) return false;
    offset = operand.lastIndex;
    return token[3] ? column(token) >= 0 : Number.isFinite(Number(token[0]));
  }

  /** @param depth - Current nesting of scalar expressions.
   * @returns Whether all operands are independent. The native calculator owns precedence and rounding. */
  function expression(depth: number): boolean {
    if (depth > 8 || !scalar(depth)) return false;
    spaces();
    while (offset < source.length && "+-*/".includes(source[offset]!)) {
      offset++;
      if (!scalar(depth)) return false;
      spaces();
    }
    return true;
  }

  // Requiring complete consumption excludes unsupported trailing references, spills and unions.
  return expression(0) && offset === source.length;
}

/** @param snapshot - Workbook settings and the complete directory, including hidden sheets.
 * @returns The per-input rule. Streaming consumers must apply it to every input before calculating any row. */
export function createWorkbookRowInputValidator(snapshot: WorkbookSnapshot | WorkbookCalculationSource) {
  const settings = snapshot.calculationSettings;
  if (settings?.mode === "manual" || settings?.iterativeCalculation || settings?.precisionAsDisplayed
    || snapshot.formulaResults?.length || snapshot.definedNames?.length || snapshot.externalLinks?.length
    || snapshot.structuredTables?.length || snapshot.sheets.some(sheet => sheet.conditionalFormats?.length || sheet.validations?.length)) {
    throw new WorkbookError("calculation-unavailable", unsupported);
  }
  const names = new Set(snapshot.sheets.map(sheet => sheet.name));
  /** @param row - Source row. @param input - Proposed immutable input. */
  function validate(row: number, input: WorkbookCell | null): void {
    if (!input) return;
    if (input.kind === "value" && !input.textRuns && (typeof input.value !== "string" || input.value.length <= 256)) return;
    if (input.kind === "formula" && !input.externalResult && !input.savedCalculation && local(input.formula, row, names)) return;
    throw new WorkbookError("calculation-unavailable", unsupported);
  }
  return validate;
}

/** @param snapshot - Automatic scalar workbook to evaluate using independent rows.
 * @returns A validator for individual edits after verifying every initial input. */
export function validateWorkbookRowCalculation(snapshot: WorkbookSnapshot) {
  const validate = createWorkbookRowInputValidator(snapshot);
  for (const sheet of snapshot.sheets) for (const { row, input } of sheet.cells) validate(row, input);
  return validate;
}

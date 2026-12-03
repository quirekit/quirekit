import type { WorkbookErrorCell } from "../../../model/types";
import type { WorkbookPivotScalar } from "./types";

export const pivotDivisionError = Object.freeze({ kind: "error", code: "#DIV/0!" } satisfies WorkbookErrorCell);
export const pivotNumberError = Object.freeze({ kind: "error", code: "#NUM!" } satisfies WorkbookErrorCell);
export const pivotValueError = Object.freeze({ kind: "error", code: "#VALUE!" } satisfies WorkbookErrorCell);
export const pivotNumberPattern = /^(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[Ee][+-]?[0-9]+)?$/u;

/** @param value - Evaluated arithmetic result. @returns Normalized number or its worksheet overflow error. */
export function workbookPivotFinite(value: number): number | WorkbookErrorCell {
  return Number.isFinite(value) ? (value === 0 ? 0 : value) : pivotNumberError;
}

/** @param value - Scalar expression result. @returns Excel arithmetic coercion or the original error. */
export function workbookPivotNumber(value: WorkbookPivotScalar): number | WorkbookErrorCell {
  if (typeof value === "object") return value;
  if (typeof value !== "string") return workbookPivotFinite(Number(value));
  const text = value.trim();
  return pivotNumberPattern.test(text.replace(/^[+-]/u, "")) ? workbookPivotFinite(Number(text)) : pivotValueError;
}

/** @param value - Scalar passed to a logical condition. @returns The condition or an error. */
export function workbookPivotLogical(value: WorkbookPivotScalar): boolean | WorkbookErrorCell {
  if (typeof value === "object") return value;
  if (typeof value !== "string") return Boolean(value);
  const word = value.toUpperCase();
  return word === "TRUE" ? true : word === "FALSE" ? false : pivotValueError;
}

/** @param operator - Validated prefix sign or postfix percentage. @param value - Operand value.
 * @returns Numeric output or the operand's error. */
export function evaluateWorkbookPivotUnary(operator: string, value: WorkbookPivotScalar): WorkbookPivotScalar {
  const number = workbookPivotNumber(value);
  if (typeof number !== "number") return number;
  return operator === "%" ? number / 100 : operator === "-" ? -number : number;
}

/** @param value - Non-error comparison operand. @returns Its rank among spreadsheet scalar types. */
function scalarRank(value: string | number | boolean): number {
  return typeof value === "number" ? 0 : typeof value === "string" ? 1 : 2;
}

/** @param left - Non-error left value. @param right - Non-error right value. @returns Comparison by type, then by value. */
function compare(left: string | number | boolean, right: string | number | boolean): number {
  const order = scalarRank(left) - scalarRank(right);
  if (order) return order;
  if (typeof left === "string" && typeof right === "string") {
    return left.toUpperCase().localeCompare(right.toUpperCase(), "en");
  }
  return Number(left) - Number(right);
}

/** @param operator - Parsed arithmetic or comparison operator. @param left - Left operand. @param right - Right operand.
 * @returns The result, including either operand's error. */
export function evaluateWorkbookPivotBinary(operator: string, left: WorkbookPivotScalar, right: WorkbookPivotScalar): WorkbookPivotScalar {
  if (typeof left === "object") return left;
  if (typeof right === "object") return right;
  switch (operator) {
    case "=": return compare(left, right) === 0;
    case "<>": return compare(left, right) !== 0;
    case "<": return compare(left, right) < 0;
    case ">": return compare(left, right) > 0;
    case "<=": return compare(left, right) <= 0;
    case ">=": return compare(left, right) >= 0;
    case "&": {
      const text = [left, right].map(value => typeof value === "boolean" ? String(value).toUpperCase() : String(value)).join("");
      return text.length <= 32767 ? text : pivotValueError;
    }
  }
  const a = workbookPivotNumber(left), b = workbookPivotNumber(right);
  if (typeof a !== "number") return a;
  if (typeof b !== "number") return b;
  switch (operator) {
    case "+": return workbookPivotFinite(a + b);
    case "-": return workbookPivotFinite(a - b);
    case "*": return workbookPivotFinite(a * b);
    case "/": return b === 0 ? pivotDivisionError : workbookPivotFinite(a / b);
    case "^": return a === 0 && b < 0 ? pivotDivisionError : a === 0 && b === 0 ? pivotNumberError : workbookPivotFinite(a ** b);
    default: return pivotValueError;
  }
}

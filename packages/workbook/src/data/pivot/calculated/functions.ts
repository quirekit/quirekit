import type { WorkbookErrorCell } from "../../../model/types";
import { pivotDivisionError, pivotNumberError, workbookPivotFinite, workbookPivotLogical, workbookPivotNumber } from "./operations";
import type { WorkbookPivotScalar } from "./types";

/** Signature and implementation for a deterministic scalar function. */
type PivotMath = readonly [
  minimum: number, maximum: number, calculate: (values: readonly number[]) => number | WorkbookErrorCell
];

/** @param value - Numeric argument. @param decimals - Requested decimal places.
 * @param mode - Rounding direction. @returns Rounded number with Excel's sign convention. */
function round(value: number, decimals: number, mode: "nearest" | "away" | "toward"): number {
  const factor = 10 ** Math.trunc(decimals);
  if (!factor) return mode === "away" && value !== 0 ? Math.sign(value) * Infinity : 0;
  const scaled = Math.abs(value) * factor;
  if (!Number.isFinite(scaled)) return value;
  const noise = Math.min(Number.EPSILON * scaled, 1e-9);
  const rounded = mode === "nearest" ? Math.round(scaled + noise)
    : mode === "away" ? Math.ceil(scaled - noise) : Math.floor(scaled + noise);
  return Math.sign(value) * rounded / factor;
}

/** @param values - Numeric scalar arguments. @returns Sum in argument order. */
function sum(values: readonly number[]): number { return values.reduce((total, value) => total + value, 0); }

const mathFunctions: Readonly<Record<string, PivotMath>> = Object.freeze({
  ABS: [1, 1, ([value]) => Math.abs(value!)],
  AVERAGE: [1, 255, values => sum(values) / values.length],
  EXP: [1, 1, ([value]) => Math.exp(value!)],
  INT: [1, 1, ([value]) => Math.floor(value!)],
  LN: [1, 1, ([value]) => value! > 0 ? Math.log(value!) : pivotNumberError],
  LOG: [1, 2, ([value, base = 10]) => value! > 0 && base > 0 && base !== 1 ? Math.log(value!) / Math.log(base) : pivotNumberError],
  LOG10: [1, 1, ([value]) => value! > 0 ? Math.log10(value!) : pivotNumberError],
  MAX: [1, 255, values => Math.max(...values)],
  MIN: [1, 255, values => Math.min(...values)],
  MOD: [2, 2, ([value, divisor]) => divisor === 0 ? pivotDivisionError : value! - divisor! * Math.floor(value! / divisor!)],
  POWER: [2, 2, ([value, power]) => value === 0 && power === 0 ? pivotNumberError
    : value === 0 && power! < 0 ? pivotDivisionError : value! ** power!],
  PRODUCT: [1, 255, values => values.reduce((product, value) => product * value, 1)],
  ROUND: [2, 2, ([value, places]) => round(value!, places!, "nearest")],
  ROUNDDOWN: [2, 2, ([value, places]) => round(value!, places!, "toward")],
  ROUNDUP: [2, 2, ([value, places]) => round(value!, places!, "away")],
  SIGN: [1, 1, ([value]) => Math.sign(value!)],
  SQRT: [1, 1, ([value]) => Math.sqrt(value!)],
  SUM: [1, 255, sum],
  TRUNC: [1, 2, ([value, places = 0]) => round(value!, places, "toward")]
});

const controlFunctions: Readonly<Record<string, readonly [number, number]>> = Object.freeze({
  IF: [2, 3], IFERROR: [2, 2], IFNA: [2, 2], AND: [1, 255], OR: [1, 255], NOT: [1, 1], TRUE: [0, 0], FALSE: [0, 0]
});

/** @param name - Uppercase function identifier. @returns Accepted arity of a supported function. */
export function workbookPivotFunctionArity(name: string): readonly [number, number] | undefined {
  if (Object.hasOwn(controlFunctions, name)) return controlFunctions[name];
  const rule = Object.hasOwn(mathFunctions, name) ? mathFunctions[name] : undefined;
  if (rule) return [rule[0], rule[1]];
}

/** @param name - Validated function name. @param count - Number of arguments.
 * @param read - Evaluates one argument on demand. @returns Calculated scalar. */
export function evaluateWorkbookPivotFunction(name: string, count: number, read: (index: number) => WorkbookPivotScalar): WorkbookPivotScalar {
  switch (name) {
    case "IF": {
      const condition = workbookPivotLogical(read(0));
      if (typeof condition !== "boolean") return condition;
      return condition ? read(1) : count > 2 ? read(2) : false;
    }
    case "IFERROR":
    case "IFNA": {
      const value = read(0);
      return typeof value === "object" && (name === "IFERROR" || value.code === "#N/A") ? read(1) : value;
    }
    case "TRUE": return true;
    case "FALSE": return false;
    case "NOT": {
      const value = workbookPivotLogical(read(0));
      return typeof value === "boolean" ? !value : value;
    }
    case "AND":
    case "OR": {
      let result = name === "AND";
      for (let index = 0; index < count; index++) {
        const value = workbookPivotLogical(read(index));
        if (typeof value !== "boolean") return value;
        result = name === "AND" ? result && value : result || value;
      }
      return result;
    }
  }
  const values: number[] = [];
  for (let index = 0; index < count; index++) {
    const value = workbookPivotNumber(read(index));
    if (typeof value !== "number") return value;
    values.push(value);
  }
  const result = mathFunctions[name]![2](values);
  return typeof result === "number" ? workbookPivotFinite(result) : result;
}

import type { FieldFormulaFunction } from "../types";

/** Standard Word function/constant discovery facts, including scalar arity. */
export const FIELD_FORMULA_FUNCTIONS: readonly FieldFormulaFunction[] = Object.freeze([
  { name: "ABS", example: "ABS(-22)", minimum: 1, maximum: 1, range: false },
  { name: "AND", example: "AND(1=1,2>1)", minimum: 2, maximum: 2, range: false },
  { name: "AVERAGE", example: "AVERAGE(2,4,6)", minimum: 2, maximum: Infinity, range: true },
  { name: "COUNT", example: "COUNT(2,4,6)", minimum: 2, maximum: Infinity, range: true },
  { name: "DEFINED", example: "DEFINED(Amount)", minimum: 1, maximum: 1, range: false },
  { name: "FALSE", example: "FALSE", minimum: 0, maximum: 0, range: false },
  { name: "IF", example: "IF(750>=700,75,0)", minimum: 3, maximum: 3, range: false },
  { name: "INT", example: "INT(-5.67)", minimum: 1, maximum: 1, range: false },
  { name: "MAX", example: "MAX(2,4,6)", minimum: 2, maximum: Infinity, range: true },
  { name: "MIN", example: "MIN(2,4,6)", minimum: 2, maximum: Infinity, range: true },
  { name: "MOD", example: "MOD(7,3)", minimum: 2, maximum: 2, range: false },
  { name: "NOT", example: "NOT(1=1)", minimum: 1, maximum: 1, range: false },
  { name: "OR", example: "OR(1=1,1=5)", minimum: 2, maximum: 2, range: false },
  { name: "PRODUCT", example: "PRODUCT(2,4,6)", minimum: 2, maximum: Infinity, range: true },
  { name: "ROUND", example: "ROUND(100/3,2)", minimum: 2, maximum: 2, range: false },
  { name: "SIGN", example: "SIGN(-11)", minimum: 1, maximum: 1, range: false },
  { name: "SUM", example: "SUM(2,4,6)", minimum: 2, maximum: Infinity, range: true },
  { name: "TRUE", example: "TRUE", minimum: 0, maximum: 0, range: false }
].map(item => Object.freeze(item)));

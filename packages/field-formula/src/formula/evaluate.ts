import { FormulaFailure, failFormula } from "./failure";
import { formatFieldFormula, roundFieldFormula } from "./format";
import type { FieldFormulaEvaluationResult, FieldFormulaExpression, FieldFormulaNumberResult, FieldFormulaResolver, FieldFormulaSpec } from "../types";

/** @param value - Arithmetic output. @returns Same finite value, with signed zero normalized. */
function finite(value: number): number {
  if (!Number.isFinite(value)) failFormula("formula-numeric-overflow");
  return Object.is(value, -0) ? 0 : value;
}

/** @param operator - Admitted binary operator. @param left - Left operand. @param right - Right operand. @returns Finite scalar output. */
function binary(operator: string, left: number, right: number): number {
  if (operator === "/" && right === 0) failFormula("formula-division-by-zero");
  switch (operator) {
    case "+": return finite(left + right);
    case "-": return finite(left - right);
    case "*": return finite(left * right);
    case "/": return finite(left / right);
    case "^": return finite(left ** right);
    case "=": return Number(left === right);
    case "<>": return Number(left !== right);
    case "<": return Number(left < right);
    case ">": return Number(left > right);
    case "<=": return Number(left <= right);
    case ">=": return Number(left >= right);
    default: return failFormula();
  }
}

/** @param name - Standard function. @param values - Already evaluated scalar/range arguments. @returns Finite output. */
function call(name: string, values: readonly number[]): number {
  const a = values[0]!, b = values[1]!;
  switch (name) {
    case "ABS": return Math.abs(a);
    case "AND": return Number(a !== 0 && b !== 0);
    case "AVERAGE": if (!values.length) failFormula("formula-division-by-zero"); return finite(values.reduce((sum, value) => sum + value, 0) / values.length);
    case "COUNT": return values.length;
    case "DEFINED": return 1;
    case "IF": return a !== 0 ? b : values[2]!;
    case "INT": return Math.trunc(a);
    case "MAX": if (!values.length) failFormula("empty-formula-range"); return Math.max(...values);
    case "MIN": if (!values.length) failFormula("empty-formula-range"); return Math.min(...values);
    case "MOD": if (b === 0) failFormula("formula-division-by-zero"); return finite(a % b);
    case "NOT": return Number(a === 0);
    case "OR": return Number(a !== 0 || b !== 0);
    case "PRODUCT": return finite(values.reduce((product, value) => product * value, 1));
    case "ROUND": return roundFieldFormula(a, b);
    case "SIGN": return Math.sign(a);
    case "SUM": return finite(values.reduce((sum, value) => sum + value, 0));
    default: return failFormula("unsupported-formula-function");
  }
}

/** @param spec - Fully admitted syntax. @param resolver - Immutable document sources, when available. @returns Scalar outcome before display formatting. */
export function evaluateFieldFormulaNumber(spec: FieldFormulaSpec, resolver?: FieldFormulaResolver): FieldFormulaNumberResult {
  /** @param ast - Bounded expression subtree. @returns Finite numeric result. */
  function evaluate(ast: FieldFormulaExpression): number {
    if (ast.kind === "number") return finite(ast.value);
    if (ast.kind === "name") return resolver ? finite(resolver.name(ast.name)) : failFormula("missing-field-document-context");
    if (ast.kind === "unary") return finite(evaluate(ast.operand) * (ast.operator === "-" ? -1 : 0.01));
    if (ast.kind === "binary") return binary(ast.operator, evaluate(ast.left), evaluate(ast.right));
    if (ast.kind !== "call") return failFormula("invalid-formula-range");
    // Word evaluates both IF branches. DEFINED only converts an absent named
    // source to zero; arithmetic, protection and corrupt dependencies still fail.
    try {
      const values = ast.arguments.flatMap(argument => argument.kind === "range" || argument.kind === "direction"
        ? resolver ? resolver.range(argument) : failFormula("missing-field-document-context") : [evaluate(argument)]);
      if (values.length > 10000) failFormula("formula-complexity-limit");
      return finite(call(ast.name, values));
    } catch (error) {
      if (ast.name === "DEFINED" && error instanceof FormulaFailure && error.diagnostic === "missing-reference-target") return 0;
      throw error;
    }
  }
  try { return { ok: true, value: evaluate(spec.ast) }; }
  catch (error) { if (error instanceof FormulaFailure) return { ok: false, diagnostic: error.diagnostic }; throw error; }
}

/** @param spec - Complete supported formula. @param resolver - Immutable document sources. @returns Display result or preservation reason. */
export function evaluateFieldFormula(spec: FieldFormulaSpec, resolver?: FieldFormulaResolver): FieldFormulaEvaluationResult {
  const result = evaluateFieldFormulaNumber(spec, resolver);
  if (!result.ok) return result;
  try { return { ok: true, value: formatFieldFormula(result.value, spec.numberPicture) }; }
  catch (error) { if (error instanceof FormulaFailure) return { ok: false, diagnostic: error.diagnostic }; throw error; }
}

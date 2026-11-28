import { FIELD_FORMULA_FUNCTIONS } from "./catalog";
import { isFormulaRange, readFormulaCellAddress } from "./address";
import { failFormula } from "./failure";
import type { FormulaToken, FieldFormulaExpression } from "../types";

const precedence: Readonly<Record<string, number>> = { ">=": 10, ">": 10, "<=": 10, "<": 10, "<>": 20, "=": 30, "+": 40, "-": 40, "*": 60, "/": 60, "^": 70 };
const directions = new Set(["ABOVE", "BELOW", "LEFT", "RIGHT"]);

/** @param expression - Complete bounded expression. @returns Derived syntax tree, or throws a stable failure. */
export function parseFieldFormula(expression: string): FieldFormulaExpression {
  const tokens = scanFormula(expression);
  let cursor = 0, count = 0;
  /** @param node - New syntax node. @returns Same node after complexity admission. */
  function node(node: FieldFormulaExpression): FieldFormulaExpression {
    if (++count > 1024) failFormula("formula-complexity-limit");
    return node;
  }
  /** @param depth - Current recursion depth. @returns One operand including an optional range. */
  function primary(depth: number): FieldFormulaExpression {
    if (depth > 64) failFormula("formula-complexity-limit");
    const token = tokens[cursor++];
    if (!token) failFormula();
    if (token.text === "-") return node({ kind: "unary", operator: "-", operand: expressionAt(80, depth + 1) });
    if (token.text === "(") {
      const value = expressionAt(0, depth + 1);
      if (tokens[cursor++]?.text !== ")") failFormula();
      return value;
    }
    if (tokens[cursor]?.text === ":") {
      cursor++;
      const last = tokens[cursor++];
      if (!last || !isFormulaRange(token.text, last.text)) failFormula();
      return node({ kind: "range", from: token.text, to: last.text });
    }
    if (token.kind === "number") return node({ kind: "number", value: Number(token.text) });
    if (token.kind !== "name") failFormula();
    const name = token.text.toUpperCase(), definition = FIELD_FORMULA_FUNCTIONS.find(item => item.name === name);
    if (name === "TRUE" || name === "FALSE") return node({ kind: "number", value: name === "TRUE" ? 1 : 0 });
    if (tokens[cursor]?.text === "(") {
      if (!definition) failFormula("unsupported-formula-function");
      cursor++;
      const args: FieldFormulaExpression[] = [];
      if (tokens[cursor]?.text !== ")") {
        for (;;) {
          args.push(expressionAt(0, depth + 1));
          if (tokens[cursor]?.text !== ",") break;
          cursor++;
        }
      }
      if (tokens[cursor++]?.text !== ")") failFormula();
      const singleRange = args.length === 1 && definition.range && (args[0]!.kind === "range" || args[0]!.kind === "direction"
        || (args[0]!.kind === "name" && readFormulaCellAddress(args[0]!.name) !== null));
      if (!singleRange && (args.length < definition.minimum || args.length > definition.maximum)) failFormula("invalid-formula-arguments");
      return node({ kind: "call", name, arguments: args });
    }
    if (definition) failFormula();
    if (directions.has(name)) return node({ kind: "direction", name: name as "ABOVE" | "BELOW" | "LEFT" | "RIGHT" });
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,39}$/u.test(token.text)) failFormula("unsupported-field-name");
    return node({ kind: "name", name: token.text });
  }
  /** @param minimum - Parent binding precedence. @param depth - Bounded grammar depth. @returns Complete expression subtree. */
  function expressionAt(minimum: number, depth: number): FieldFormulaExpression {
    let left = primary(depth);
    for (;;) {
      const operator = tokens[cursor]?.text;
      if (operator === "%" && minimum <= 50) { cursor++; left = node({ kind: "unary", operator, operand: left }); continue; }
      const binding = operator === undefined ? undefined : precedence[operator];
      if (binding === undefined || binding < minimum) return left;
      cursor++;
      left = node({ kind: "binary", operator: operator!, left, right: expressionAt(operator === "^" ? binding : binding + 1, depth + 1) });
    }
  }
  const ast = expressionAt(0, 0);
  if (cursor !== tokens.length) failFormula();
  validateRangeRoles(ast, false);
  return ast;
}

/** @param source - Original expression. @returns Bounded lexical tokens with no executable strings. */
function scanFormula(source: string): readonly FormulaToken[] {
  if (!source.trim() || source.length > 8192) failFormula();
  const tokens: FormulaToken[] = [];
  let offset = 0;
  while (offset < source.length) {
    if (/\s/u.test(source[offset]!)) { offset++; continue; }
    const tail = source.slice(offset), number = /^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)/u.exec(tail), name = /^[A-Za-z_][A-Za-z0-9_]*/u.exec(tail);
    const symbol = /^(?:<=|>=|<>|[+\-*/^%=<>(),:])/u.exec(tail);
    const text = (number ?? name ?? symbol)?.[0];
    if (text === undefined) failFormula();
    tokens.push({ text, kind: number ? "number" : name ? "name" : "symbol" });
    if (tokens.length > 2048) failFormula("formula-complexity-limit");
    offset += text.length;
  }
  return tokens;
}

/** @param ast - Parsed subtree. @param allowed - Whether the immediate parent consumes a table list. */
function validateRangeRoles(ast: FieldFormulaExpression, allowed: boolean): void {
  if (ast.kind === "range" || ast.kind === "direction") { if (!allowed) failFormula("invalid-formula-range"); return; }
  if (ast.kind === "binary") { validateRangeRoles(ast.left, false); validateRangeRoles(ast.right, false); }
  if (ast.kind === "unary") validateRangeRoles(ast.operand, false);
  if (ast.kind === "call") for (const argument of ast.arguments) validateRangeRoles(argument, FIELD_FORMULA_FUNCTIONS.find(item => item.name === ast.name)!.range);
}

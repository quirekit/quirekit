import { scanWorkbookFormula, workbookFormulaFunctionName } from "../../../formula/tokens";
import { WorkbookError } from "../../../model/error";
import type { WorkbookErrorCell } from "../../../model/types";
import { workbookPivotFunctionArity } from "./functions";
import { pivotFormulaErrorPattern, workbookPivotReferenceName } from "./names";
import { pivotNumberPattern, workbookPivotFinite } from "./operations";
import type { WorkbookPivotCompiledFormula, WorkbookPivotExpression } from "./types";

const precedence = new Map(Object.entries({ "=": 1, "<>": 1, "<": 1, ">": 1, "<=": 1, ">=": 1,
  "&": 2, "+": 3, "-": 3, "*": 4, "/": 4, "^": 5, "%": 6 }));

/** @param body - Formula without its leading equals sign. @returns Tokens with numeric exponent signs and multi-character operators combined. */
function tokensOf(body: string): string[] {
  const tokens = [...scanWorkbookFormula(body)];
  const words: string[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!, following = tokens[index + 1], exponent = tokens[index + 2];
    const joined = token.text + (following?.text ?? "");
    const literal = token.text === "#" ? pivotFormulaErrorPattern.exec(body.slice(token.start))?.[0] : undefined;
    if (literal) {
      words.push(literal.toUpperCase());
      while (tokens[index + 1] && tokens[index + 1]!.start < token.start + literal.length) index++;
    } else if (following?.start === token.end && exponent?.start === following.end
      && /^[0-9.]+[Ee][+-]$/u.test(joined) && /^[0-9]+$/u.test(exponent.text)) {
      words.push(joined + exponent.text);
      index += 2;
    } else if (following?.start === token.end && ["<>", ">=", "<="].includes(joined)) {
      words.push(joined);
      index++;
    } else words.push(token.text);
  }
  return words;
}

/** Resolves field names without granting the formula access to any worksheet coordinates.
 * @param formula - Authored expression. @param fields - Field offsets indexed by uppercase captions.
 * @returns Parsed expression and the source or calculated fields on which it depends. */
export function parseWorkbookPivotFormula(formula: string, fields: ReadonlyMap<string, number>): WorkbookPivotCompiledFormula {
  const words = tokensOf(formula.slice(1));
  if (words.length > 512) throw new WorkbookError("resource-limit", "公式太复杂，请拆成多个计算字段。");
  const references = new Set<number>();
  let index = 0;

  /** @param expected - Required punctuation. */
  function expect(expected: string): void {
    if (words[index++] !== expected) throw new WorkbookError("invalid-input", "公式需要 " + expected + "。");
  }

  /** @param name - Native function identifier. @returns A validated scalar call. */
  function call(name: string): WorkbookPivotExpression {
    const key = workbookFormulaFunctionName(name);
    const arity = workbookPivotFunctionArity(key);
    if (!arity) throw new WorkbookError("invalid-input", "暂不支持函数 " + name + "。");
    expect("(");
    const args: WorkbookPivotExpression[] = [];
    if (words[index] !== ")") {
      args.push(read(0));
      while (words[index] === ",") { index++; args.push(read(0)); }
    }
    expect(")");
    if (args.length < arity[0] || args.length > arity[1]) {
      throw new WorkbookError("invalid-input", "请检查 " + name + " 的参数个数。");
    }
    return { kind: "call", name: key, args };
  }

  /** @returns The next operand, resolving nested expressions and prefix signs. */
  function operand(): WorkbookPivotExpression {
    const token = words[index++];
    if (!token) throw new WorkbookError("invalid-input", "公式缺少计算项。");
    if (token === "(") {
      const value = read(0);
      expect(")");
      return value;
    }
    if (token === "+" || token === "-") return { kind: "unary", operator: token, operand: operand() };
    if (pivotNumberPattern.test(token)) return { kind: "constant", value: workbookPivotFinite(Number(token)) };
    if (/^"(?:[^"]|"")*"$/u.test(token)) return { kind: "constant", value: token.slice(1, -1).replaceAll('""', '"') };
    if (pivotFormulaErrorPattern.test(token)) return { kind: "constant", value: Object.freeze({ kind: "error", code: token as WorkbookErrorCell["code"] }) };
    if (words[index] === "(" && /^[\p{L}_][\p{L}\p{N}\p{M}_.]*$/u.test(token)) return call(token);
    if (/^(TRUE|FALSE)$/iu.test(token)) return { kind: "constant", value: token.toUpperCase() === "TRUE" };
    const caption = workbookPivotReferenceName(token);
    const field = caption === undefined ? undefined : fields.get(caption.toUpperCase());
    if (field === undefined) throw new WorkbookError("invalid-input", "请检查字段引用 " + token + "。");
    references.add(field);
    return { kind: "field", index: field };
  }

  /** @param minimum - Lowest operator binding permitted in this subexpression.
   * @returns An expression grouped by spreadsheet precedence and left-to-right evaluation. */
  function read(minimum: number): WorkbookPivotExpression {
    let left = operand();
    for (let next = words[index]; next !== undefined; next = words[index]) {
      const binding = precedence.get(next);
      if (binding === undefined || binding < minimum) break;
      index++;
      left = next === "%" ? { kind: "unary", operator: next, operand: left }
        : { kind: "binary", operator: next, left, right: read(binding + 1) };
    }
    return left;
  }

  const expression = read(0);
  if (index !== words.length) throw new WorkbookError("invalid-input", "公式无法解析 " + words[index] + "。");
  return { expression, references: [...references], cost: words.length };
}

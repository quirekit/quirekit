import { directText, walkElements } from "../xml/query";
import { arrayTokens, numberPattern, reportClause, type ClauseContext } from "./context";

/** Operand counts of the abbreviated path operators in table 36. */
const operandCounts: Readonly<Record<string, number>> = {
  S: 2,
  M: 2,
  L: 2,
  Q: 4,
  B: 6,
  A: 7,
  C: 0
};

/**
 * Checks `AbbreviatedData` against the operator grammar of 9.1, table 36.
 *
 * Every operator must be one of S, M, L, Q, B, A, C followed by its exact
 * number of numeric operands; the arc flags `large` and `sweep` are 0 or 1.
 *
 * @param context - Clause context.
 */
export function checkPathData(context: ClauseContext): void {
  for (const { part, root } of context.parts) {
    walkElements(root, (element, path, ancestors) => {
      if (element.local !== "AbbreviatedData") {
        return;
      }
      const problem = pathDataProblem(directText(element));
      if (problem) {
        reportClause(
          context,
          { part, path, element, ancestors },
          "path-data",
          `${ancestors.at(-1)?.local ?? ""}/AbbreviatedData`,
          "9.1 表 36",
          problem
        );
      }
    });
  }
}

/**
 * Parses abbreviated path data and describes the first grammar error.
 *
 * @param data - Path data text.
 * @returns Chinese explanation, or undefined when the data is well-formed.
 */
export function pathDataProblem(data: string): string | undefined {
  const tokens = arrayTokens(data);
  let index = 0;

  while (index < tokens.length) {
    const operator = tokens[index]!;
    const count = operandCounts[operator];

    if (count === undefined) {
      return `第 ${index + 1} 个记号 "${operator}" 不是表 36 定义的操作符`;
    }

    const operands = tokens.slice(index + 1, index + 1 + count);

    if (operands.length < count || operands.some(operand => !numberPattern.test(operand))) {
      return `操作符 ${operator} 需要 ${count} 个数值操作数`;
    }
    if (
      (operator === "A" && !["0", "1"].includes(operands[3]!)) ||
      (operator === "A" && !["0", "1"].includes(operands[4]!))
    ) {
      return "圆弧操作符 A 的 large 与 sweep 只能取 0 或 1";
    }

    index += 1 + count;
  }
  return undefined;
}

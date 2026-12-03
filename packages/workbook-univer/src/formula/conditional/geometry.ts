import type { IRange } from "@univerjs/core";
import { scanWorkbookFormula, workbookFormulaFunctionName } from "@quirekit/workbook";

/** @param formula - Predicate anchored at the first evaluation cell. @param cell - Relative reference to that cell.
 * @returns Predicate whose argumentless position functions use the evaluated cell, including on blank targets. */
export function projectPositionFunctions(formula: string, cell: string): string {
  const tokens = [...scanWorkbookFormula(formula)];
  let result = "", start = 0;
  for (let index = 0; index < tokens.length - 2; index++) {
    const token = tokens[index]!, opening = tokens[index + 1]!, closing = tokens[index + 2]!;
    if (token.kind !== "word" || opening.text !== "(" || closing.text !== ")"
      || !["ROW", "COLUMN"].includes(workbookFormulaFunctionName(token.text))) continue;
    // Other formulas have no authored cell position in Univer. A relative argument
    // supplies the same coordinate that Excel assigns when the rule moves across its range.
    result += formula.slice(start, opening.end) + cell;
    start = opening.end;
  }
  return result + formula.slice(start);
}

/** @param ranges - Original disjoint rectangles. @param row - Bottommost row. @param column - Evaluation anchor column.
 * @returns The synthetic dependency origin first, followed by every other source target exactly once. */
export function evaluationRanges(ranges: readonly IRange[], row: number, column: number): IRange[] {
  const origin = { startRow: row, endRow: row, startColumn: column, endColumn: column };
  const result: IRange[] = [origin];
  for (const range of ranges) {
    if (range.endRow !== row || column < range.startColumn || column > range.endColumn) {
      result.push(range);
      continue;
    }
    if (range.startRow < row) result.push({ ...range, endRow: row - 1 });
    if (range.startColumn < column) result.push({ ...origin, startColumn: range.startColumn, endColumn: column - 1 });
    if (range.endColumn > column) result.push({ ...origin, startColumn: column + 1, endColumn: range.endColumn });
  }
  return result;
}

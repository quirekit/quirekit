import { indexWorkbookRanges } from "../../model/range-index";
import type { WorkbookAddress } from "../../model/types";
import type { WorkbookSession } from "../../session/types";
import { workbookValidationDefinitionForRange, workbookValidationUsesRelativeFormula } from "./evaluation/formula";
import type { WorkbookValidationRule } from "./types";

/** @param workbook - Read authority. @param cell - One logical worksheet cell.
 * @returns Existing rule definition without evaluating list sources. */
export function workbookValidationDefinitionAt(workbook: Pick<WorkbookSession, "dataValidations">, { sheetId, row, column }: WorkbookAddress) {
  return workbook.dataValidations(sheetId, { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column })[0]?.definition;
}

/** @param reference - Rule at the active cell. @param candidates - Stored validation rectangles.
 * @returns Rules on the same sheet with the same settings at their respective origins. */
export function matchingWorkbookValidationRules(reference: WorkbookValidationRule,
  candidates: readonly WorkbookValidationRule[]): readonly WorkbookValidationRule[] {
  const settings = JSON.stringify(reference.definition);
  const relative = workbookValidationUsesRelativeFormula(reference.definition);
  return candidates.filter(rule => {
    if (rule.range.sheetId !== reference.range.sheetId || rule.definition.type !== reference.definition.type) return false;
    if (rule === reference) return true;
    if (JSON.stringify(workbookValidationDefinitionForRange(rule, reference.range)) !== settings) return false;
    // A projection that loses a reference cannot establish that the original two rules agree.
    if (!relative && !workbookValidationUsesRelativeFormula(rule.definition)) return true;
    return JSON.stringify(workbookValidationDefinitionForRange(reference, rule.range)) === JSON.stringify(rule.definition);
  });
}

/** @param rules - Disjoint validation rectangles. @returns A point query which prunes unrelated ranges. */
export function indexWorkbookValidationRules(rules: readonly WorkbookValidationRule[]) {
  const scan = indexWorkbookRanges(rules, rule => rule.range);
  /** @param sheetId - Sheet owning the coordinate. @param row - Zero-based row. @param column - Zero-based column.
   * @returns The unique rule definition covering this cell. */
  return function definitionAt(sheetId: string, row: number, column: number) {
    let result: WorkbookValidationRule["definition"] | undefined;
    scan({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, rule => {
      result = rule.definition;
      return true;
    });
    return result;
  };
}

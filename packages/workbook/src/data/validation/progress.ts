import { parseWorkbookInput } from "../../model/input";
import type { WorkbookAddress, WorkbookCell } from "../../model/types";
import type { WorkbookSession } from "../../session/types";
import { workbookValidationDefinitionAt } from "./lookup";
import type { WorkbookProgressValidationRule, WorkbookValidationRule } from "./types";

/** Default solid bar color for new progress rules. */
export const workbookProgressColor = "#62B9E8";
/** Native percent format for numeric cells covered by progress. */
export const workbookProgressNumberFormat = "0%";

/** @param rules - Worksheet input rules. @returns Only the regions that show a progress bar. */
export function workbookProgressRules(rules: readonly WorkbookValidationRule[] = []): readonly WorkbookProgressValidationRule[] {
  return rules.filter((rule): rule is WorkbookProgressValidationRule => rule.definition.type === "progress");
}

/** @param workbook - Direct range query. @param cell - Position of the current input.
 * @returns Whether the user enters percentages at this position. */
export function workbookCellUsesProgress(workbook: Pick<WorkbookSession, "dataValidations">, cell: WorkbookAddress): boolean {
  return workbookValidationDefinitionAt(workbook, cell)?.type === "progress";
}

/** @param fraction - Authored numeric progress. @returns A percentage for the editing buffer without display rounding. */
export function formatWorkbookProgressEntry(fraction: number): string {
  const percentage = fraction * 100;
  if (Number.isFinite(percentage)) return `${Number(percentage.toPrecision(15))}%`;
  const [digits, exponent] = fraction.toExponential().split("e");
  return `${digits}e${Number(exponent) + 2}%`;
}

/** @param text - User entry in a progress cell. @param openedText - Previously stored literal text.
 * @returns Typed cell source. Bare numbers in the editor represent percentages, while formulas retain their original expression. */
export function parseWorkbookProgressEntry(text: string, openedText?: string): WorkbookCell | null {
  if (openedText === undefined || openedText !== text) {
    const numeric = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*%?$/iu.exec(text.trim());
    if (numeric && Number.isFinite(Number(numeric[1]))) return { kind: "value", value: Number(numeric[1]) / 100 };
    if (text === "%") return null;
  }
  return parseWorkbookInput(text, openedText);
}

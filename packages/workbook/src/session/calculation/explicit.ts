import { captureWorkbookFormulaResults, indexWorkbookFormulaResults, retainWorkbookFormulaResults,
  sameWorkbookFormulaResults } from "../../formula/results/cache";
import type { WorkbookFormulaResultsChange, WorkbookRecalculation } from "../../formula/results/types";
import { WorkbookError } from "../../model/error";
import type { WorkbookSnapshot } from "../../model/types";
import type { createWorkbookCalculation } from "./runtime";

/** @param snapshot - Authored inputs at the basis revision. @param calculation - Published calculator.
 * @param scope - Checked target and formula count. @returns Reversible, isolated calculation results. */
export async function calculateWorkbookResults(snapshot: WorkbookSnapshot,
  calculation: Awaited<ReturnType<typeof createWorkbookCalculation>>, scope: WorkbookRecalculation): Promise<WorkbookFormulaResultsChange> {
  const before = snapshot.formulaResults ?? captureWorkbookFormulaResults(snapshot, calculation.read, calculation.spills());
  const results = await calculation.recalculate({ ...snapshot, formulaResults: before }, scope.sheetId);
  const after = retainWorkbookFormulaResults({ ...snapshot, formulaResults: results })!.entries;
  const change = Object.freeze({ before, after });
  assertWorkbookRecalculation(scope, change);
  return change;
}

/** @param scope - Claimed calculation scope. @param change - Authoritative before and after results. */
export function assertWorkbookRecalculation(scope: WorkbookRecalculation, change: WorkbookFormulaResultsChange): void {
  const { sheetId, formulaCount } = scope;
  const { before, after } = change;
  if (!before || !after || before.length !== after.length || !Number.isSafeInteger(formulaCount) || formulaCount <= 0
    || sheetId !== undefined && (typeof sheetId !== "string" || !sheetId)) {
    throw new WorkbookError("invalid-input", "The recalculation result does not match its scope.");
  }
  const previous = indexWorkbookFormulaResults(before);
  if (sheetId !== undefined && !sameWorkbookFormulaResults(
    before.filter(entry => entry.sheetId !== sheetId), after.filter(entry => entry.sheetId !== sheetId))) {
    throw new WorkbookError("invalid-input", "An explicit recalculation changed a formula result outside its scope.");
  }
  let count = 0;
  for (const entry of after) {
    if (!previous(entry)) throw new WorkbookError("invalid-input", "The recalculation moved a formula result.");
    if (sheetId === undefined || entry.sheetId === sheetId) count++;
  }
  if (count !== formulaCount) throw new WorkbookError("invalid-input", "The number of recalculated formulas does not match its scope.");
}

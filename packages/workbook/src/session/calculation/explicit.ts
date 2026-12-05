import { captureWorkbookFormulaResults, indexWorkbookFormulaResults, retainWorkbookFormulaResults,
  sameWorkbookFormulaResults } from "../../formula/results/cache";
import type { WorkbookFormulaResultsChange, WorkbookRecalculation } from "../../formula/results/types";
import { WorkbookError } from "../../model/error";
import { workbookColumns } from "../../model/range";
import type { WorkbookAddress, WorkbookCellChange, WorkbookSnapshot } from "../../model/types";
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

/** @param scope - Claimed calculation scope. @param change - Authoritative before and after results.
 * @param generated - Any changes of formulas in dependent merge outputs. */
export function assertWorkbookRecalculation(scope: WorkbookRecalculation, change: WorkbookFormulaResultsChange,
  generated: readonly WorkbookCellChange[] = []): void {
  const { sheetId, formulaCount } = scope;
  const { before, after } = change;
  if (!before || !after || !Number.isSafeInteger(formulaCount) || formulaCount <= 0
    || sheetId !== undefined && (typeof sheetId !== "string" || !sheetId)) {
    throw new WorkbookError("invalid-input", "The recalculation result does not match its scope.");
  }
  /** @param address - Formula position in the original or resulting workbook. @returns Stable identity for scope validation. */
  const key = ({ sheetId, row, column }: WorkbookAddress) => `${sheetId}:${row * workbookColumns + column}`;
  const rewritten = new Set(generated.filter(({ before, after }) => before?.kind === "formula" || after?.kind === "formula").map(({ address }) => key(address)));
  const priorScope = rewritten.size ? before.filter(entry => !rewritten.has(key(entry))) : before;
  const nextScope = rewritten.size ? after.filter(entry => !rewritten.has(key(entry))) : after;
  if (priorScope.length !== nextScope.length) throw new WorkbookError("invalid-input", "The recalculation moved a formula result.");
  const previous = indexWorkbookFormulaResults(priorScope);
  if (sheetId !== undefined && !sameWorkbookFormulaResults(
    priorScope.filter(entry => entry.sheetId !== sheetId), nextScope.filter(entry => entry.sheetId !== sheetId))) {
    throw new WorkbookError("invalid-input", "An explicit recalculation changed a formula result outside its scope.");
  }
  for (const entry of nextScope) {
    if (!previous(entry)) throw new WorkbookError("invalid-input", "The recalculation moved a formula result.");
  }
  const count = sheetId === undefined ? before.length : before.filter(entry => entry.sheetId === sheetId).length;
  if (count !== formulaCount) throw new WorkbookError("invalid-input", "The number of recalculated formulas does not match its scope.");
}

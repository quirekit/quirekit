import { captureWorkbookFormulaResults, indexWorkbookFormulaResults, retainWorkbookFormulaResults, sameWorkbookFormulaResults } from "../../formula/results/cache";
import type { WorkbookStoredFormulaResult } from "../../formula/results/types";
import { WorkbookError } from "../../model/error";
import { workbookFilterVisibilityChanged } from "../../data/filter/scope";
import { sameWorkbookInputValue } from "../../model/cell";
import { workbookColumns } from "../../model/range";
import type { WorkbookAddress } from "../../model/types";
import type { WorkbookDraft } from "../types";
import { assertWorkbookRecalculation, calculateWorkbookResults } from "./explicit";
import { projectManualFormulaResults } from "./manual";
import type { WorkbookCalculationEffects, WorkbookCalculationTransition } from "./types";

/** @param step - Current-to-next calculation inputs. @param previous - Fill applied since the original revision.
 * @param desired - Next fill against that original revision. @returns Results and manual lag measured against the live workbook. */
export async function resolveWorkbookFillCalculation(step: WorkbookCalculationTransition, previous: WorkbookDraft,
  desired: WorkbookDraft): Promise<WorkbookCalculationEffects> {
  const originalResults = previous.formulaResultsChange ? previous.formulaResultsChange.before ?? undefined : step.results;
  const originalPending = previous.formulaPendingChange ? previous.formulaPendingChange.before ?? undefined : step.pendingRevision;
  const inputs = desired.changes.filter(({ before, after }) => !sameWorkbookInputValue(before, after));
  const affectsCalculation = inputs.length > 0 || desired.filterChanges?.some(({ before, after }) => workbookFilterVisibilityChanged(before, after)) === true;
  const resolved = await resolveWorkbookCalculationEffects({ ...step, draft: desired, results: originalResults, pendingRevision: originalPending,
    inputs, affectsCalculation });
  const before = step.results ?? null, after = resolved.results ? resolved.results.after : originalResults ?? null;
  const pendingBefore = step.pendingRevision ?? null, pendingAfter = resolved.pending ? resolved.pending.after : originalPending ?? null;
  return {
    ...(!sameWorkbookFormulaResults(before ?? undefined, after ?? undefined) && { results: { before, after } }),
    ...(pendingBefore !== pendingAfter && { pending: { before: pendingBefore, after: pendingAfter } })
  };
}

/** @param step - Prepared publication and the calculation basis. @returns Exact retained results and lag of the new revision. */
export async function resolveWorkbookCalculationEffects(step: WorkbookCalculationTransition): Promise<WorkbookCalculationEffects> {
  const { calculation, draft, replay, manual, wasManual, revision, affectsCalculation, inputs, positions } = step;
  let results = draft.formulaResultsChange;
  let calculatedEveryFormula = false;
  const recalculation = draft.recalculation;
  if (recalculation) {
    if (!results) {
      if (replay) throw new WorkbookError("invalid-input", "A replayed recalculation requires its published results.");
      results = await calculateWorkbookResults(step.previous(), calculation, recalculation);
    } else assertWorkbookRecalculation(recalculation, results);
  } else if (!results && manual) {
    if (replay && !step.results) throw new WorkbookError("invalid-input", "A new manual calculation mode requires its published results.");
    const previous = step.results ?? captureWorkbookFormulaResults(step.previous(), calculation.read, calculation.spills());
    const movesFormulas = positions.length > 0 || draft.worksheetDelta !== undefined;
    const changesFormulas = inputs.some(({ before, after }) => before?.kind === "formula" || after?.kind === "formula");
    const authored = draft.authoredFormulas ?? [];
    const retained = movesFormulas || changesFormulas ? projectManualFormulaResults(step.next(), previous, authored, positions) : previous;
    if (authored.length) {
      if (replay) throw new WorkbookError("invalid-input", "New formulas in a replayed manual edit require their published results.");
      const after = await calculateNewManualFormulas(step, retained, authored);
      calculatedEveryFormula = after.length === authored.length && after.every(entry => entry.result.status !== "unavailable");
      results = Object.freeze({ before: previous, after });
    } else if (!wasManual || !step.results || !sameWorkbookFormulaResults(previous, retained)) {
      // Entering manual mode must keep an undo checkpoint even when the current values already have native caches.
      results = Object.freeze({ before: previous, after: retained });
    }
  } else if (!results && wasManual) {
    if (replay) throw new WorkbookError("invalid-input", "A replayed change to automatic calculation requires its published results.");
    const next = step.next();
    const calculated = await calculation.recalculate(next, undefined, step.appearance);
    const retained = retainWorkbookFormulaResults({ ...next, formulaResults: calculated })!.entries;
    results = Object.freeze({ before: step.results ?? null, after: retained });
  } else if (!results && step.results && affectsCalculation) {
    results = Object.freeze({ before: step.results, after: null });
  }

  const entries = results ? results.after : step.results;
  const before = step.pendingRevision ?? null;
  if (draft.formulaPendingChange) {
    const after = draft.formulaPendingChange.after;
    if (draft.formulaPendingChange.before !== before || after !== null
      && (!manual || !entries?.length || !Number.isSafeInteger(after) || after < 0 || after > revision)) {
      throw new WorkbookError("invalid-input", "The pending formula state is inconsistent with its publication.");
    }
    return { results, pending: draft.formulaPendingChange };
  }
  let after = before;
  if (!manual || !entries?.length) after = null;
  else if (recalculation) {
    if (recalculation.sheetId === undefined || recalculation.formulaCount === entries.length) after = null;
    else if (before !== null || !sameWorkbookFormulaResults(results?.before ?? undefined, entries)) after = revision;
  } else if (calculatedEveryFormula) after = null;
  else if (affectsCalculation) after = revision;
  const recordsPendingBasis = before !== after || manual !== wasManual || (manual && (recalculation !== undefined || calculatedEveryFormula));
  return { results, ...(recordsPendingBasis && { pending: Object.freeze({ before, after }) }) };
}

/** @param step - Checked calculation transition. @param retained - Caches in final coordinates.
 * @param authored - Newly written expressions. @returns A version with only the authored formula results replaced. */
async function calculateNewManualFormulas(step: WorkbookCalculationTransition, retained: readonly WorkbookStoredFormulaResult[],
  authored: readonly WorkbookAddress[]): Promise<readonly WorkbookStoredFormulaResult[]> {
  const next = { ...step.next(), formulaResults: retained };
  const all = await step.calculation.calculateEditedFormulas(next, authored, step.appearance);
  const calculated = indexWorkbookFormulaResults(all);
  const prior = indexWorkbookFormulaResults(retained);
  const newResults = new Map<string, Set<number>>();
  for (const address of authored) {
    if (!calculated(address)) throw new WorkbookError("invalid-input", "A newly written formula is missing from its calculation.");
    const cells = newResults.get(address.sheetId) ?? new Set<number>();
    cells.add(address.row * workbookColumns + address.column);
    newResults.set(address.sheetId, cells);
  }
  /** @param address - Current formula address. @returns Whether this edit supplied a new expression there. */
  function replaced(address: WorkbookAddress): boolean {
    return newResults.get(address.sheetId)?.has(address.row * workbookColumns + address.column) === true;
  }
  const spills = [
    ...retained.flatMap(entry => entry.spill && !replaced(entry) ? [entry.spill] : []),
    ...all.flatMap(entry => entry.spill && replaced(entry) ? [entry.spill] : [])
  ];
  return captureWorkbookFormulaResults(next, address => {
    return replaced(address) ? calculated(address)! : prior(address)!;
  }, spills);
}

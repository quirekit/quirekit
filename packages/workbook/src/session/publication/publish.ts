import { assertWorkbookValidation, WorkbookValidationError } from "../../data/validation/evaluation/evaluate";
import { createWorkbookValidationReader } from "../../data/validation/evaluation/resolve";
import { retainWorkbookFormulaResults } from "../../formula/results/cache";
import { workbookLiteralResult } from "../../model/cell";
import { workbookConditionalUsesFormula } from "../../presentation/conditional/formulas";
import { workbookFillUndo } from "../structure/refill";
import { assertWorkbookSourceTableSpills } from "../structure/tables";
import { createWorkbookStore } from "../../model/store";
import type { WorkbookAddress, WorkbookCellChange, WorkbookCellResult, WorkbookRange } from "../../model/types";
import { createWorkbookFormatStore } from "../../presentation/store";
import { assertWorkbookSpillLayout, retainWorkbookSpillCalculation } from "../calculation/spill";
import { resolveWorkbookCalculationEffects, resolveWorkbookFillCalculation } from "../calculation/transition";
import type { WorkbookCalculationPreparation, WorkbookCalculationTransition } from "../calculation/types";
import { draftCellKey } from "../overlay";
import type { WorkbookPublicationPolicy } from "../journal/types";
import type { WorkbookDraft, WorkbookReceipt, WorkbookRevisionEvent } from "../types";
import { installWorkbookPublication } from "./install";
import { prepareWorkbookPublication } from "./prepare";
import type { WorkbookPublicationContext } from "./types";

/**
 * Binds the native edit publisher to the workbook's current calculation and journal.
 * @param context - Canonical state, calculator and final publication ports.
 * @returns The single-writer operation used for commits, replay and inverse patches.
 */
export function createWorkbookPublisher(context: WorkbookPublicationContext) {
  const { state, dateSystem, calculation, checkpoint, notify } = context;

  /**
   * @param kind - Operation which produced the patch.
   * @param operationId - Logical operation identity.
   * @param draft - Validated input patch.
   * @param recheck - Last-minute candidate and cancellation checks.
   * @param record - Records the receipt and the reversible patch, including the original basis of a replaced fill.
   * @param policy - Trust boundary for either local validation and persistence or confirmed replay.
   * @returns Receipt for the new state or a no-op on the same revision.
   */
  return async function publish(
    kind: WorkbookRevisionEvent["kind"], operationId: string, draft: WorkbookDraft,
    recheck: () => void, record: (event: WorkbookRevisionEvent, resolved: WorkbookDraft) => void, policy: WorkbookPublicationPolicy = {}
  ): Promise<WorkbookReceipt> {
    const { models } = state;
    const plan = prepareWorkbookPublication(context, kind, draft, policy);
    const {
      nextRevision, authorizeDraft, nextDirectory, tableLayout, stagedValidation, installMerges, position,
      nextAppearance, nextNames, inputChanges, currentArrays, rebuildForInputs, manual, previousSettings,
      nextCalculationSettings, affectsCalculation, nextInputs, structuralDirectory
    } = plan;
    const { conditionalFormatChanges, recalculation } = draft;

    const step: WorkbookCalculationTransition = {
      calculation, draft, replay: Boolean(policy.replay), wasManual: previousSettings.mode === "manual", manual,
      precisionAsDisplayed: nextCalculationSettings.precisionAsDisplayed === true,
      results: models.formulaResults?.entries, pendingRevision: models.formulaPendingRevision, revision: nextRevision,
      affectsCalculation,
      inputs: inputChanges, positions: position?.move ?? [], appearance: nextAppearance,
      previous: checkpoint, next: nextInputs
    };
    const { results: formulaResultsChange, pending: formulaPendingChange } = await (policy.fill && affectsCalculation
      ? resolveWorkbookFillCalculation(step, policy.fill.previous, policy.fill.desired) : resolveWorkbookCalculationEffects(step, policy.recalculationBasis));
    const nextValues = formulaResultsChange ? formulaResultsChange.after : models.formulaResults?.entries;
    const pendingRevision = formulaPendingChange ? formulaPendingChange.after ?? undefined : models.formulaPendingRevision;
    let recordedDraft = formulaResultsChange !== draft.formulaResultsChange || formulaPendingChange !== draft.formulaPendingChange
      ? { ...draft, formulaResultsChange, formulaPendingChange } : draft;
    // A bounded circular calculation starts from the same inputs on a live replica and on a reopened checkpoint.
    const restartIteration = !manual && nextCalculationSettings.iterativeCalculation && inputChanges.length > 0;
    const rebindManualFormulas = manual && inputChanges.some(({ before, after }) => before?.kind === "formula" || after?.kind === "formula");
    // Only local, nonstructural literal changes can leave the existing immutable spill index intact.
    const retained = models.formulaResults;
    const identity = retained?.spills.entries.length && !rebuildForInputs && !manual && !restartIteration
      && !policy.replay && !policy.fill && !recalculation && !draft.calculationSettingsChange && !draft.worksheetDelta
      && !draft.positionEdits?.length && !conditionalFormatChanges?.length && inputChanges.length
      && inputChanges.every(({ before, after }) => (!before || before.kind === "value") && (!after || after.kind === "value"))
      ? calculation.resultIdentity() : undefined;
    const stableHistory = identity !== undefined && (kind === "undo" || kind === "redo")
      && nextValues === retained!.entries && formulaResultsChange?.before === nextValues;
    const replacesResults = !stableHistory && formulaResultsChange && (nextValues || !inputChanges.length);
    const snapshot = (rebuildForInputs || restartIteration || replacesResults || rebindManualFormulas)
      ? { ...nextInputs(),
        ...(nextValues && { formulaResults: nextValues }),
        ...(pendingRevision !== undefined && { formulaPendingRevision: pendingRevision }) }
      : undefined;
    let nextFormulaResults = formulaResultsChange && !stableHistory ? (snapshot ? retainWorkbookFormulaResults(snapshot) : undefined) : retained;
    const nextStore = snapshot && structuralDirectory && createWorkbookStore(snapshot);
    const nextFormats = snapshot && structuralDirectory && createWorkbookFormatStore(snapshot, models.structure.appearance);

    /** @param result - Settled calculation. @param spills - Its derived outputs. @param testFormulas - Candidate predicate solver.
     * @returns Pending validation when the edited cells use custom formulas. */
    const prepare: WorkbookCalculationPreparation = (result, spills, testFormulas) => {
      recheck();
      authorizeDraft();
      if (!policy.replay && !manual && !draft.formulaResultsChange && !recalculation && affectsCalculation
        && (spills.length || currentArrays?.entries.length)) {
        // Journal the same dependents even when this calculation retires the last array.
        nextFormulaResults = identity !== undefined && calculation.resultIdentity() === identity
          ? retained! : retainWorkbookSpillCalculation(nextInputs(), result, spills);
        recordedDraft = { ...recordedDraft, formulaResultsChange: {
          before: models.formulaResults?.entries ?? null, after: nextFormulaResults.entries
        } };
      }
      if (nextFormulaResults?.spills.entries.length && (installMerges || tableLayout || nextFormulaResults !== models.formulaResults)) {
        assertWorkbookSpillLayout(nextFormulaResults.spills.entries,
          installMerges?.intersects ?? (range => models.merges.list(range.sheetId, range).length > 0));
        assertWorkbookSourceTableSpills(nextAppearance, nextFormulaResults.spills.entries);
      }
      if (!policy.replay && !policy.pendingDerivedWrites && kind === "commit" && (stagedValidation || models.validations.hasRules())) {
        /** @param error - Failed candidate check. Lets private previews record advisory messages. */
        function handleValidation(error: unknown): void {
          if (!(error instanceof WorkbookValidationError) || error.code !== "validation-warning" || !policy.onValidationWarning) throw error;
          policy.onValidationWarning(error);
        }
        try {
          const spillAt = (address: WorkbookAddress) => nextFormulaResults?.spills.at(address)?.range;
          const read = readProposedValues(nextStore?.get ?? models.store.get, draft.changes,
            address => nextFormulaResults?.read(address) ?? result(address), spillAt);
          const pending = assertWorkbookValidation(draft.validationInputs ?? draft.changes, stagedValidation?.at ?? models.validations.at,
            createWorkbookValidationReader(read, spillAt, nextDirectory, nextNames),
            policy.acceptWarnings === true, dateSystem, testFormulas);
          return pending?.catch(handleValidation);
        } catch (error) { handleValidation(error); }
      }
    };

    /** @returns Authorized published change after the candidate is fully checked. */
    function install(): WorkbookRevisionEvent {
      // A predicate can await the engine. Check the candidate's lifetime and grants at the last synchronous boundary.
      recheck();
      authorizeDraft();
      // The published transition and the undo entry have different starting points after a fill mode change.
      const fillUndo = policy.fill && workbookFillUndo(policy.fill.previous, policy.fill.desired, recordedDraft);
      const event = installWorkbookPublication(state, kind, operationId, draft, plan, {
        recordedDraft, fillUndo, nextStore, nextFormats, nextFormulaResults, pendingRevision
      }, policy);
      record(event, fillUndo ?? recordedDraft);
      return event;
    }

    /** @returns Recorded results for a diverging inverse, including volatile formulas, before any values become visible. */
    function restoreHistory() {
      if (calculation.resultIdentity() !== identity) return { ...nextInputs(), formulaResults: retained!.entries };
      return undefined;
    }

    // Keep formula-driven style results at the same revision as the input or rule changes.
    const formulaRules = conditionalFormatChanges?.filter(({ before, after }) =>
      before.some(rule => workbookConditionalUsesFormula(rule.predicate)) || after.some(rule => workbookConditionalUsesFormula(rule.predicate)));
    const event = snapshot ? await calculation.replace(snapshot, install, position ? nextAppearance ?? { styles: [], sheets: new Map() } : undefined, prepare)
      : await calculation.apply(inputChanges, install, prepare, formulaRules, stableHistory ? restoreHistory : undefined);
    if (plan.changed) notify(event);
    return event.receipt;
  };
}

/** @param committed - Current authoritative input reader. @param changes - Final sparse patch.
 * @param result - Staged formula results. @param spillAt - Staged derived cell coverage.
 * @returns A lazy reader for the proposed revision. */
function readProposedValues(
  committed: ReturnType<typeof createWorkbookStore>["get"], changes: readonly WorkbookCellChange[],
  result: (address: WorkbookAddress) => WorkbookCellResult, spillAt: (address: WorkbookAddress) => WorkbookRange | undefined
): (address: WorkbookAddress) => WorkbookCellResult {
  let pending: Map<string, Map<number, WorkbookCellChange>> | undefined;
  return address => {
    if (!pending) {
      pending = new Map();
      for (const change of changes) {
        const { sheetId } = change.address;
        const positions = pending.get(sheetId) ?? new Map<number, WorkbookCellChange>();
        positions.set(draftCellKey(change.address), change);
        pending.set(sheetId, positions);
      }
    }
    const change = pending.get(address.sheetId)?.get(draftCellKey(address));
    const input = change ? change.after : committed(address);
    return input?.kind === "formula" || !input && spillAt(address) ? result(address) : workbookLiteralResult(input);
  };
}

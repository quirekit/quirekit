import { WorkbookError } from "../../model/error";
import { borrowNumberInputs } from "./inputs";
import type { WorkbookCalculationSource, WorkbookRange } from "../../model/types";
import type { WorkbookPublicationContext } from "../publication/types";
import type { WorkbookReceipt, WorkbookRevisionEvent } from "../types";
import type { WorkbookNumberOptions, WorkbookNumberPatch } from "./types";

/** @param context - Current authoring and calculation authority. @param scope - Explicit raw numeric range.
 * Rejects edits that require validation, object updates or a distinct calculation policy. */
export function assertNumberScope({ state: { models } }: WorkbookPublicationContext, scope: WorkbookRange): void {
  const { sheetId } = scope;
  const settings = models.calculationSettings;
  if (models.merges.list(sheetId, scope).length || models.validations.list(sheetId, scope).length
    || models.checkboxes.list(sheetId, scope).length || models.tables.list().length || models.pivots.list().length
    || models.tableMergeRecipes.length || models.store.autoFilter(sheetId) || models.formulaResults
    || settings.mode === "manual" || settings.iterativeCalculation || settings.precisionAsDisplayed) {
    throw new WorkbookError("invalid-input", "批量调整不支持合并、有效性规则、筛选表或特殊计算设置。");
  }
}

/** @param context - Live state and sole publishing lane. @param metadata - Current names, settings and native rules.
 * @returns A single publication using a private calculation view over committed inputs. */
export function createNumberPublisher(context: WorkbookPublicationContext, metadata: (source: WorkbookCalculationSource) => WorkbookCalculationSource) {
  const { state, calculation, authorize, notify } = context;
  /** @param kind - Local transaction or history direction. @param operationId - Idempotent operation identity.
   * @param patch - Verified private buffers. @param check - Caller, revision and lifetime checks.
   * @param record - Records the local history cursor before observers run.
   * @param progress - Scheduled calculation input updates. @returns Canonical receipt. */
  return async function publishNumbers(kind: WorkbookRevisionEvent["kind"], operationId: string, patch: WorkbookNumberPatch,
    check: () => void, record: (event: WorkbookRevisionEvent) => void,
    progress?: WorkbookNumberOptions["calculationProgress"]): Promise<WorkbookReceipt> {
    const { numericRange: target, after, changed } = patch;
    const { store, structure } = state.models;
    const baseRevision = state.revision;
    const receipt = Object.freeze({ operationId, baseRevision, revision: baseRevision + Number(changed > 0),
      changedCells: changed, numericRange: target });
    const event = Object.freeze({ receipt, kind, changes: Object.freeze([]) });
    check();
    authorize([target]);
    assertNumberScope(context, target);
    if (!changed) { record(event); return receipt; }
    // The calculator reads a private overlay. No second million-element array of input records is allocated.
    const inputs = borrowNumberInputs(store, patch, check, progress);
    const source = metadata({
      version: 1, id: store.id, name: store.name, dateSystem: context.dateSystem, revision: receipt.revision,
      sheets: store.worksheetPresentations(), ...inputs.readers
    });
    try {
      await calculation.replace(source, (_read, spills) => {
        inputs.assertCurrent();
        if (spills.length) throw new WorkbookError("invalid-input", "批量调整不能生成动态数组。");
        authorize([target]);
        check();
        // All values and row bounds were checked under the writer lock. No observer runs during this swap.
        store.installNumbers(target, after);
        state.revision = receipt.revision;
        record(event);
      }, structure.appearance());
    } catch (error) {
      inputs.assertCurrent();
      throw error;
    } finally { inputs.release(); }
    notify(event);
    return receipt;
  };
}

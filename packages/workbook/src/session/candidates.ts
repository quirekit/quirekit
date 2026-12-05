import { v4 as uuidv4 } from "uuid";
import { workbookMergeAutoRefreshChanges } from "../data/assembly/merge/model";
import { sameWorkbookSortState } from "../data/sort/state";
import { summarizeWorkbookFormulaSpills } from "../formula/results/cache";
import { WorkbookError } from "../model/error";
import { workbookEditFingerprint } from "./fingerprint";
import { workbookFilterEffects } from "./structure/data/filter";
import { workbookPositionEffects } from "./structure/positions";
import type { WorkbookCandidate, WorkbookDraft, WorkbookEdit, WorkbookReceipt, WorkbookStagedStep } from "./types";

/** A prepared request, or the retained idempotency record of a settled edit. */
interface Entry {
  /** Public preview and stable binding. */
  readonly preview: WorkbookCandidate;
  /** Canonical JSON identity. */
  readonly fingerprint: string;
  /** Full patch while pending. */
  draft?: WorkbookDraft;
  /** Result after publication, including a no-op. */
  receipt?: WorkbookReceipt;
}

/**
 * @returns Prepared commands and their logical idempotency ledger.
 */
export function createWorkbookCandidates() {
  const byId = new Map<string, Entry>();
  const byOperation = new Map<string, Entry>();
  let pending = 0;

  return {
    /**
     * @param request - The logical edit payload.
     * @param build - Validates and builds a new draft only for a new operation.
     * @param stepEnds - Calculation boundaries for a staged edit.
     * @returns A preview handle, reused for an identical request.
     */
    prepare(request: WorkbookEdit, build: () => WorkbookDraft, stepEnds?: readonly number[]): WorkbookCandidate {
      const fingerprint = workbookEditFingerprint(stepEnds ? { request, stepEnds } : request);
      const previous = byOperation.get(request.operationId);
      if (previous) {
        if (previous.fingerprint !== fingerprint) throw new WorkbookError("operation-conflict", "This operation identity already has a different payload.");
        return previous.preview;
      }
      if (pending >= 32) throw new WorkbookError("resource-limit", "Close or commit outstanding workbook previews before creating another.");
      const draft = build();
      const preview = describeWorkbookDraft(request, draft);
      const entry = { preview, draft, fingerprint };
      byId.set(preview.id, entry);
      byOperation.set(request.operationId, entry);
      pending++;
      return preview;
    },
    /** @param id - Candidate identity. @returns Its internal entry. */
    get(id: string): Entry {
      const entry = byId.get(id);
      if (!entry) throw new WorkbookError("unknown-candidate", "The workbook candidate has been cancelled or does not exist.");
      return entry;
    },
    /** @param id - Candidate identity. @param result - Published result. */
    settle(id: string, result: WorkbookReceipt): void {
      const entry = this.get(id);
      entry.receipt = result;
      delete entry.draft;
      pending--;
    },
    /** @param id - Candidate to discard. @returns Whether a pending candidate was discarded. */
    cancel(id: string): boolean {
      const entry = byId.get(id);
      if (!entry?.draft) return false;
      byId.delete(id);
      byOperation.delete(entry.preview.operationId);
      pending--;
      return true;
    },
    /** @param operationId - Logical identity. @returns Whether an edit already owns it. */
    has(operationId: string): boolean { return byOperation.has(operationId); },
    /** @param operationId - Logical identity. @returns Published result when present. */
    receipt(operationId: string): WorkbookReceipt | undefined { return byOperation.get(operationId)?.receipt; },
    /** Drops pending data and the local idempotency ledger. */
    clear(): void { byId.clear(); byOperation.clear(); pending = 0; }
  };
}

/** @param request - Original edit identity and revision. @param draft - Validated cumulative patch.
 * @returns The bounded candidate summary without reserving a publication idempotency record. */
export function describeWorkbookDraft(request: Omit<WorkbookEdit, "commands">, draft: WorkbookDraft): WorkbookCandidate {
  const formulaSpillChanges = summarizeWorkbookFormulaSpills(draft.formulaResultsChange);
  const mergeAutoRefreshChanges = workbookMergeAutoRefreshChanges(draft.mergeRecipeChanges);
  return Object.freeze({
    id: uuidv4(), operationId: request.operationId, baseRevision: request.baseRevision,
    changedCells: draft.changes.length, ranges: draft.ranges, risk: draft.risk,
    sample: Object.freeze(draft.changes.slice(0, 20)),
    ...workbookPositionEffects(draft.positionEdits),
    ...workbookFilterEffects(draft.filterChanges),
    ...(draft.sortChanges && { sortChanges: draft.sortChanges }),
    ...(draft.viewChanges && { viewChanges: draft.viewChanges }),
    ...(draft.dimensionChanges && { dimensionChanges: draft.dimensionChanges }),
    ...(draft.chartChanges && { chartChanges: draft.chartChanges }),
    ...(draft.pictureChanges && { pictureChanges: draft.pictureChanges }),
    ...(draft.shapeChanges && { shapeChanges: draft.shapeChanges }),
    ...(draft.pivotChanges && { pivotChanges: draft.pivotChanges }),
    ...(draft.structuredTableChanges && { structuredTableChanges: draft.structuredTableChanges }),
    ...(draft.commentChanges && { commentChanges: draft.commentChanges }),
    ...(draft.definedNameChanges && { definedNameChanges: draft.definedNameChanges }),
    ...(draft.calculationSettingsChange && { calculationSettingsChange: draft.calculationSettingsChange }),
    ...(draft.recalculation && { recalculation: draft.recalculation }),
    ...(formulaSpillChanges && { formulaSpillChanges }),
    ...(draft.cleanupEffects && { cleanupEffects: draft.cleanupEffects }),
    ...(draft.tableAssemblyEffects && { tableAssemblyEffects: draft.tableAssemblyEffects }),
    ...(mergeAutoRefreshChanges && { mergeAutoRefreshChanges }),
    ...(draft.validationChanges && { validationChanges: draft.validationChanges }),
    ...(draft.checkboxChanges && { checkboxChanges: draft.checkboxChanges }),
    ...(draft.conditionalFormatChanges && { conditionalFormatChanges: draft.conditionalFormatChanges }),
    ...(draft.mergeChanges && {
      mergeChanges: draft.mergeChanges,
      clearedInputs: draft.changes.filter(change => change.before !== null && change.after === null).length
    }),
    ...(draft.worksheetDelta && { worksheetChanges: draft.worksheetDelta.changes })
  });
}

/** @param draft - Authorized calculated draft. @returns Summary shared by local and remote staging. */
export function describeWorkbookStagedStep(draft: WorkbookDraft): WorkbookStagedStep {
  const formulaSpillChanges = summarizeWorkbookFormulaSpills(draft.formulaResultsChange);
  let sortChangeCount = draft.sortChanges?.length ?? 0;
  for (const { before, after } of draft.structuredTableChanges ?? []) {
    for (const scope of ["table", "filter"] as const) {
      if (!sameWorkbookSortState(before?.sorts?.[scope], after?.sorts?.[scope])) sortChangeCount++;
    }
  }
  return Object.freeze({ changedCells: draft.changes.length, positionChanges: draft.positionEdits?.length ?? 0,
    ...(draft.chartChanges?.length && { chartChangeCount: draft.chartChanges.length }),
    ...(draft.pictureChanges?.length && { pictureChangeCount: draft.pictureChanges.length }),
    ...(draft.shapeChanges?.length && { shapeChangeCount: draft.shapeChanges.length }),
    ...(sortChangeCount && { sortChangeCount }),
    ...(draft.recalculation && { recalculation: draft.recalculation }),
    ...(formulaSpillChanges && { formulaSpillChanges }),
    ...(draft.calculationSettingsChange && { calculationSettingsChange: draft.calculationSettingsChange }) });
}

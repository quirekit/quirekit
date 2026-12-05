import type { WorkbookCommentActor } from "../comments/types";
import { captureWorkbookFormulaResults } from "../formula/results/cache";
import { WorkbookError } from "../model/error";
import type { WorkbookRange } from "../model/types";
import type { WorkbookPublicationPolicy } from "./journal/types";
import { openWorkbookPublication } from "./publication/runtime";
import { createWorkbookSessionReader } from "./read/runtime";
import type { WorkbookCandidateView, WorkbookDraft, WorkbookSessionOptions, WorkbookStagedView } from "./types";

/** @param source - Authoritative workbook that owns the prepared draft.
 * @param options - Original layout and formula engine used to create the source.
 * @param authorize - Current workbook write policy.
 * @param actor - Current discussion identity used for draft validation.
 * @param sortRestriction - Source restriction needed by the native reader.
 * @returns A bounded, read-only inspection of one candidate at a time. */
export function createWorkbookCandidateInspector(
  source: Awaited<ReturnType<typeof openWorkbookPublication>>,
  options: Pick<WorkbookSessionOptions, "appearance" | "calculation">,
  authorize: (ranges: readonly WorkbookRange[]) => void,
  actor: () => WorkbookCommentActor | null,
  sortRestriction: (sheetId: string) => string | undefined
) {
  let inspecting = false;

  /** @param draft - Checked patch on the current source revision.
   * @param read - Queries to run before the detached calculation is disposed.
   * @param recheck - Asserts that the source candidate, revision and caller remain current.
   * @returns The native query result, after checking the live authority again. */
  return async function inspect<Result>(draft: WorkbookDraft, read: (view: WorkbookCandidateView) => Result | Promise<Result>,
    recheck: () => void): Promise<Result> {
    if (inspecting) throw new WorkbookError("resource-limit", "Wait for the current workbook evaluation before starting another.");
    const ranges = draft.writeRanges ?? draft.ranges;
    let active = true;
    /** Guards both computation and reads if the source is edited, closed or revoked while waiting. */
    function assertCurrent(): void {
      if (!active) throw new WorkbookError("closed", "The candidate calculation view is closed.");
      recheck();
      authorize(ranges);
    }
    assertCurrent();
    inspecting = true;
    let detached: Awaited<ReturnType<typeof openWorkbookPublication>> | undefined;
    try {
      detached = await projectWorkbookDraft(source, options, authorize, actor, draft, assertCurrent);
      const { directory, sheetName, readCell, readRange, slice, aggregate, calculationPending } = createWorkbookSessionReader(detached, assertCurrent, sortRestriction);
      const result = await read(Object.freeze({ directory, sheetName, readCell, readRange, slice, aggregate, calculationPending }));
      assertCurrent();
      return result;
    } finally {
      active = false;
      try { detached?.calculation.close(); } finally { inspecting = false; }
    }
  };
}


/** @param source - Unchanged canonical workbook. @param options - Original layout and calculation adapter.
 * @param authorize - Live write policy. @param actor - Live discussion author.
 * @param draft - Reversible patch at the source revision. @param assertCurrent - Revision and caller checks.
 * @param policy - Optional diagnostics for advisory validation.
 * @returns An isolated projection installed through the normal publication path. */
export async function projectWorkbookDraft(
  source: Awaited<ReturnType<typeof openWorkbookPublication>>,
  options: Pick<WorkbookSessionOptions, "appearance" | "calculation">,
  authorize: (ranges: readonly WorkbookRange[]) => void,
  actor: () => WorkbookCommentActor | null,
  draft: WorkbookDraft, assertCurrent: () => void,
  policy?: Pick<WorkbookPublicationPolicy, "onValidationWarning" | "replay" | "pendingDerivedWrites" | "recalculationBasis">
) {
  const snapshot = source.snapshot();
  // A manual or explicit calculation starts with the actual volatile values of the source revision.
  const capturesCurrentResults = draft.recalculation || draft.calculationSettingsChange?.after.mode === "manual";
  const basis = capturesCurrentResults && !snapshot.formulaResults && !policy?.replay
    ? { ...snapshot, formulaResults: captureWorkbookFormulaResults(snapshot, source.calculation.read) }
    : snapshot;
  const detached = await openWorkbookPublication(basis, options, authorize, actor);
  try {
    assertCurrent();
    let projectedDraft = draft;
    const receipt = await detached.publish("commit", policy?.replay?.operationId ?? "candidate-evaluation", draft, assertCurrent,
      (_event, resolved) => { projectedDraft = resolved; }, policy);
    assertCurrent();
    return Object.assign(detached, { projectedReceipt: receipt, projectedDraft });
  } catch (error) {
    try { detached.calculation.close(); } catch { /* Preserve the original calculation or authority error. */ }
    throw error;
  }
}

/** @param detached - Installed private projection. @param assertView - Guards each authorized read.
 * @param sortRestriction - Source restriction for reordering on this workbook.
 * @returns Native query methods, without a publication or snapshot port. */
export function createWorkbookDraftView(detached: Awaited<ReturnType<typeof openWorkbookPublication>>, assertView: () => void,
  sortRestriction: (sheetId: string) => string | undefined): WorkbookStagedView {
  return Object.freeze({ ...createWorkbookSessionReader(detached, assertView, sortRestriction),
    commentThreads() { assertView(); return detached.commentThreads(); }
  });
}

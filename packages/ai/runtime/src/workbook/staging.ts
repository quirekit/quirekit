import { WorkbookError, type WorkbookEdit, type WorkbookStagedEdit, type WorkbookStagedStep } from "@quirekit/workbook";
import type { Static } from "typebox";
import { QuireDocumentSdkError } from "../document-sdk/error";
import { enqueueDocumentWrite } from "../document-sdk/write-queue";
import type { QuireDocumentToolContext } from "../document-tools";
import { requireCurrentWorkbook, rethrowWorkbookError } from "./target";
import { scopeWorkbookTaskWrites, workbookTaskCommands } from "./tasks/scope";
import { checkWorkbookCommandParameters, resolveWorkbookOperations, workbookAuthoredComments, type workbookOperationsSchema } from "./tools/operations";
import type { createWorkbookEditPublisher } from "./tools/publish";
import type { QuireAiWorkbookPort, QuireAiWorkbookSdkOptions, WorkbookAiRequest } from "./types";

/** Resources and outcomes of one workbook conversation request. */
interface StagedRequest {
  /** Native draft anchored to the captured revision. */
  readonly draft: WorkbookStagedEdit;
  /** Owns aborts across all tool calls and the final review. */
  readonly controller: AbortController;
  /** Operation that represents the combined edit and receives its receipt. */
  readonly operationId: string;
  /** Comment bodies entered during the current task. */
  readonly authoredComments: Set<string>;
  /** Count of completed checkpoints. */
  steps: number;
  /** Number of changes that can invalidate previous coordinate references. */
  positionChanges: number;
  /** Why the private draft was discarded, with a retry path for invalid first input. */
  failure?: "initial-input" | "discarded";
  /** Whether the last rejected input must be corrected before publication. */
  rejectedArguments: boolean;
  /** An in-flight or completed host finalization. */
  finishing?: Promise<void>;
}

/** @param workbook - Port that owns the published workbook and its isolated draft.
 * @param options - Live workbook disclosure and authorization policy.
 * @param publish - The normal review and publication path.
 * @returns An adapter that retains stages only during an explicit host request. */
export function createWorkbookStagedRequests(workbook: QuireAiWorkbookPort, options: QuireAiWorkbookSdkOptions,
  publish: ReturnType<typeof createWorkbookEditPublisher>) {
  const active = new Map<string, StagedRequest>();

  /** @param request - Captured workbook revision. @param operationId - First edit tool call.
   * @returns The native staged transaction owned by this request. */
  function start(request: WorkbookAiRequest, operationId: string): StagedRequest {
    const controller = new AbortController();
    const draft = workbook.beginStagedEdit!({ operationId, baseRevision: request.revision },
      { signal: controller.signal, authorize: options.authorizeRead });
    const entry = { draft, operationId, controller, authoredComments: new Set<string>(), steps: 0, positionChanges: 0,
      rejectedArguments: false };
    active.set(request.identity.id, entry);
    return entry;
  }

  /** @returns Failure for a draft that can no longer be published. */
  function failedDraft(): QuireDocumentSdkError {
    return new QuireDocumentSdkError("draft-discarded", "A workbook edit step failed. The draft was discarded. Start a new request to retry.");
  }

  return {
    /** @param request - Captured workbook request. @param operations - Model commands.
     * @param context - SDK invocation. @returns Facts about the staged changes. */
    async append(request: WorkbookAiRequest, operations: Static<typeof workbookOperationsSchema>, context: QuireDocumentToolContext) {
      const existing = active.get(request.identity.id);
      if (existing?.failure === "discarded") throw failedDraft();
      if (existing?.finishing) throw new QuireDocumentSdkError("operation-conflict", "The workbook request is already being reviewed.");
      if (options.task?.kind === "split" && existing?.steps) {
        throw new QuireDocumentSdkError("operation-conflict", "One split is already staged for review.");
      }
      // Reject malformed requests before opening or applying a native edit step.
      let commands: WorkbookEdit["commands"];
      try {
        checkWorkbookCommandParameters(workbookTaskCommands(workbook, options.task), operations);
        commands = scopeWorkbookTaskWrites(workbook, options.task, resolveWorkbookOperations(request, operations), request);
      } catch (error) {
        if (existing) existing.rejectedArguments = true;
        throw error;
      }
      const entry = existing && !existing.failure ? existing : start(request, context.callId);
      /** Cancels the entire private draft if the current edit stops. */
      function abort(): void { entry.controller.abort(context.signal.reason); }
      context.signal.addEventListener("abort", abort, { once: true });
      try {
        context.signal.throwIfAborted();
        const step = await entry.draft.append(commands);
        context.signal.throwIfAborted();
        for (const text of workbookAuthoredComments(operations)) entry.authoredComments.add(text);
        entry.steps++;
        entry.rejectedArguments = false;
        if (step.positionChanges !== entry.positionChanges) {
          request.ranges.clear();
          entry.positionChanges = step.positionChanges;
        }
        const mode = changedCalculationMode(step);
        const precision = changedCalculationPrecision(step);
        const recalculateBeforeSave = step.calculationSettingsChange?.after.recalculateBeforeSave;
        if (options.task?.kind === "formula") return {
          value: { status: "staged", baseRevision: request.revision, step: entry.steps, changedCells: step.changedCells },
          summary: `Staged ${step.changedCells} formula inputs for review. The workbook has not changed.`
        };
        return {
          value: { status: "staged", baseRevision: request.revision, step: entry.steps, changedCells: step.changedCells,
            ...(step.chartChangeCount && { chartChangeCount: step.chartChangeCount }),
            ...(step.pictureChangeCount && { pictureChangeCount: step.pictureChangeCount }),
            ...(step.shapeChangeCount && { shapeChangeCount: step.shapeChangeCount }),
            ...(step.sortChangeCount && { sortChangeCount: step.sortChangeCount }),
            ...(step.recalculation && { recalculation: step.recalculation }),
            ...(step.formulaSpillChanges && { formulaSpillChanges: step.formulaSpillChanges }),
            ...(recalculateBeforeSave !== undefined && { recalculateBeforeSave }),
            ...(precision !== undefined && { precisionAsDisplayed: precision }),
            ...(mode && { calculationMode: mode, existingFormulaResults: mode === "automatic" ? "recalculated" : "retained" }) },
          summary: describeStage(entry.steps, step, mode, options.task?.kind === "analysis")
        };
      } catch (error) {
        // The native draft is closed after a failed step. With no accepted checkpoint,
        // corrected input can start a fresh draft at the same captured revision.
        const initialInput = entry.steps === 0 && error instanceof WorkbookError
          && (error.code === "invalid-input" || error.code === "unknown-sheet");
        entry.failure = initialInput ? "initial-input" : "discarded";
        entry.controller.abort();
        if (initialInput) throw new QuireDocumentSdkError(error.code, `${error.message} Correct the input and resend the complete first edit.`);
        throw error;
      } finally { context.signal.removeEventListener("abort", abort); }
    },
    /** @param request - Captured request. @returns Guarded results for its most recent stage, when ready. */
    read(request: WorkbookAiRequest) {
      const entry = active.get(request.identity.id);
      if (!entry || entry.failure || !entry.steps) return undefined;
      const view = entry.draft.inspect(readers => readers);
      return { view, steps: entry.steps, selectionInvalidated: entry.positionChanges > 0 };
    },
    /** @param request - Successfully completed model turn. @param signal - Host's turn lifetime.
     * @returns Publication after required user approval. */
    finish(request: WorkbookAiRequest, signal: AbortSignal): Promise<void> {
      const entry = active.get(request.identity.id);
      if (!entry) return Promise.resolve();
      if (entry.finishing) return entry.finishing;
      const lifetime = AbortSignal.any([entry.controller.signal, signal]);
      const run = enqueueDocumentWrite(workbook, signal, async () => {
        if (entry.failure === "initial-input") {
          throw new QuireDocumentSdkError("draft-discarded", "The first workbook edit needs corrected parameters before it can be published.");
        }
        if (entry.failure) throw failedDraft();
        if (entry.rejectedArguments) {
          entry.failure = "discarded";
          entry.controller.abort();
          throw new QuireDocumentSdkError("draft-discarded", "A workbook edit was rejected and never corrected. The draft was discarded.");
        }
        try {
          lifetime.throwIfAborted();
          requireCurrentWorkbook(workbook, request);
          const { candidate, validationWarning } = entry.draft.prepare();
          try {
            await publish(candidate, request, entry.authoredComments, { callId: entry.operationId, signal: lifetime }, validationWarning);
          } finally { workbook.cancel(candidate.id); }
        } catch (error) { rethrowWorkbookError(error); }
      });
      entry.finishing = run;
      return run;
    },
    /** @param id - Request whose results have been received or whose turn stopped. */
    release(id: string): void {
      active.get(id)?.controller.abort();
      active.delete(id);
    },
    /** Discards all uncommitted requests when the host closes. */
    destroy(): void {
      for (const entry of active.values()) entry.controller.abort();
      active.clear();
    }
  };
}

/** @param step - Native calculated draft summary. @returns The new mode if the calculation policy changed. */
function changedCalculationMode(step: WorkbookStagedStep): "manual" | "automatic" | undefined {
  const settings = step.calculationSettingsChange;
  const before = settings?.before.mode ?? "automatic";
  const after = settings?.after.mode ?? "automatic";
  return before === after ? undefined : after;
}

/** @param step - Calculated draft summary. @returns The new precision policy if it changed. */
function changedCalculationPrecision(step: WorkbookStagedStep): boolean | undefined {
  const settings = step.calculationSettingsChange;
  const before = settings?.before.precisionAsDisplayed ?? false;
  const after = settings?.after.precisionAsDisplayed ?? false;
  return before === after ? undefined : after;
}

/** @param stage - One-based calculation checkpoint. @param step - Actual draft changes. @param mode - New mode if it changed.
 * @param analysis - Whether the app owns the review of results produced from a fixed source range.
 * @returns A concise model-facing report that does not claim publication. */
function describeStage(stage: number, step: WorkbookStagedStep, mode: "manual" | "automatic" | undefined, analysis: boolean): string {
  const result = mode === "automatic" ? "automatic mode, formula results recalculated in the draft"
    : mode === "manual" ? "manual mode, existing formula results retained"
    : step.recalculation ? `${step.recalculation.formulaCount} formulas recalculated` : `${step.changedCells} cell inputs changed so far`;
  const charts = step.chartChangeCount ? `, ${step.chartChangeCount} chart change${step.chartChangeCount === 1 ? "" : "s"} so far` : "";
  const sorts = step.sortChangeCount ? `, saved sort changes on ${step.sortChangeCount} worksheet(s)` : "";
  const shapes = step.shapeChangeCount ? `, ${step.shapeChangeCount} shape changes` : "";
  const save = step.calculationSettingsChange?.after.recalculateBeforeSave;
  const savePolicy = save === undefined ? "" : `, recalculation before saving ${save ? "enabled" : "disabled"}`;
  const precision = changedCalculationPrecision(step);
  const precisionPolicy = precision === undefined ? "" : precision ? ", precision as displayed" : ", full precision";
  const review = analysis ? "The app will show the calculated result for approval. When the requested outputs are staged, finish with the proposed result and source."
    : "Read the calculated draft with document_read.";
  return `Staged workbook step ${stage} (${result}${savePolicy}${precisionPolicy}${charts}${shapes}${sorts}). ${review} No changes have been published.`
    + (step.positionChanges ? " Read target ranges again after moving cells." : "");
}

import { prepareWorkbookEdit, WorkbookError, type WorkbookCandidateView, type WorkbookRange } from "@quirekit/workbook";
import type { Static } from "typebox";
import type { QuireDocumentToolContext } from "../../document-tools";
import { requireCurrentView } from "../selection/capture";
import { supportsWorkbookView } from "../selection/operations";
import { readWorkbookView } from "../selection/read";
import type { CapturedWorkbookView } from "../selection/types";
import type { QuireAiWorkbookPort, QuireAiWorkbookSdkOptions, WorkbookAiRequest } from "../types";
import { readWorkbookData } from "./data";
import { beginWorkbookCalculatedBatch, resolveWorkbookOperations } from "./operations";
import type { workbookQueries } from "./query-schema";

/** @param workbook - Native candidate and calculation authority. @param request - Captured revision and range references.
 * @param range - Output region in the candidate's coordinates. @param params - Proposed edits and native read.
 * @param context - Tool call identity and cancellation. @param authorize - Current disclosure policy.
 * @returns Hypothetical results clearly scoped to the base revision. */
export async function evaluateWorkbookEdit(workbook: QuireAiWorkbookPort, request: WorkbookAiRequest, range: WorkbookRange | CapturedWorkbookView,
  params: Static<typeof workbookQueries.evaluateEdit.params>, context: QuireDocumentToolContext, authorize: QuireAiWorkbookSdkOptions["authorizeRead"]) {
  if (!workbook.inspectCandidate) throw new WorkbookError("command-unavailable", "This workbook cannot calculate proposed edits.");
  context.signal.throwIfAborted();
  /** @returns Whether the caller may prepare an edit and receive its calculated results. */
  const allowed = () => workbook.isEditable() && authorize?.() !== false;
  if (!allowed()) throw new WorkbookError("permission-denied", "You do not have permission to evaluate edits in this workbook.");
  const catalog = workbook.commands().filter(command => !command.hostOnly);
  const viewPage = params.read.op === "readRange" ? params.read.params ?? {} : null;
  if ("ref" in range && (!viewPage || params.operations.some(({ op, target }) =>
    !supportsWorkbookView(op) || target === "workbook" || !("ref" in target) || target.ref !== range.ref))) {
    throw new WorkbookError("invalid-input", "Use setCells, pasteCells, clearCells, setCellFormat, fillCells or replaceMatchingCells with readRange on the same selection reference.");
  }
  const edit = { operationId: context.callId, baseRevision: request.revision, commands: resolveWorkbookOperations(request, params.operations, catalog) };
  /** @param view - Candidate read view. @returns Results without the private projection's revision number. */
  function read(view: WorkbookCandidateView) {
    requireCurrentView(request.view);
    if ("ref" in range) return { result: readWorkbookView(view, range, viewPage!),
      ...(view.calculationPending() && { calculationPending: true }) };
    const { revision: _revision, ...result } = readWorkbookData(view, range, params.read);
    return { result, ...(view.calculationPending() && { calculationPending: true }) };
  }
  const caller = { signal: context.signal, authorize: allowed };
  const staged = beginWorkbookCalculatedBatch(workbook, catalog, edit, caller);
  if (staged) try {
    const step = await staged.append(edit.commands);
    return { status: "evaluated", baseRevision: edit.baseRevision, changedCells: step.changedCells, ...staged.inspect(read) };
  } finally { staged.discard(); }

  const { candidate } = await prepareWorkbookEdit(workbook, edit, caller);
  try {
    return { status: "evaluated", baseRevision: candidate.baseRevision, changedCells: candidate.changedCells,
      ...await workbook.inspectCandidate(candidate.id, read, caller) };
  } finally { workbook.cancel(candidate.id); }
}

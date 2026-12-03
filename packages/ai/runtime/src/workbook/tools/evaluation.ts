import { prepareWorkbookEdit, WorkbookError, type WorkbookCandidateView, type WorkbookRange } from "@quirekit/workbook";
import type { Static } from "typebox";
import type { QuireDocumentToolContext } from "../../document-tools";
import type { QuireAiWorkbookPort, QuireAiWorkbookSdkOptions, WorkbookAiRequest } from "../types";
import { readWorkbookData } from "./data";
import { beginWorkbookCalculatedBatch, checkWorkbookCommandParameters, resolveWorkbookOperations } from "./operations";
import type { workbookQueries } from "./query-schema";

/** @param workbook - Native candidate and calculation authority. @param request - Captured revision and range references.
 * @param range - Output region in the candidate's coordinates. @param params - Proposed edits and native read.
 * @param context - Tool call identity and cancellation. @param authorize - Current disclosure policy.
 * @returns Hypothetical results clearly scoped to the base revision. */
export async function evaluateWorkbookEdit(workbook: QuireAiWorkbookPort, request: WorkbookAiRequest, range: WorkbookRange,
  params: Static<typeof workbookQueries.evaluateEdit.params>, context: QuireDocumentToolContext, authorize: QuireAiWorkbookSdkOptions["authorizeRead"]) {
  if (!workbook.inspectCandidate) throw new WorkbookError("command-unavailable", "This workbook cannot calculate proposed edits.");
  context.signal.throwIfAborted();
  /** @returns Whether the caller may prepare an edit and receive its calculated results. */
  const allowed = () => workbook.isEditable() && authorize?.() !== false;
  if (!allowed()) throw new WorkbookError("permission-denied", "You do not have permission to evaluate edits in this workbook.");
  const catalog = workbook.commands().filter(command => !command.hostOnly);
  checkWorkbookCommandParameters(catalog, params.operations);
  const edit = { operationId: context.callId, baseRevision: request.revision, commands: resolveWorkbookOperations(request, params.operations) };
  /** @param view - Candidate read view. @returns Results without the private projection's revision number. */
  function read(view: WorkbookCandidateView) {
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

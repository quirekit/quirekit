import { WorkbookPredicateCalculationRequired } from "../formula/predicate";
import { WorkbookError } from "../model/error";
import { WorkbookMergeCalculationRequired } from "./draft/calculation";
import type { WorkbookCommitOptions, WorkbookEdit, WorkbookSession, WorkbookStagedCandidate } from "./types";

/** @param options - Trusted caller authority and cancellation for this edit. */
export function assertWorkbookCommitCaller(options: WorkbookCommitOptions): void {
  options.signal?.throwIfAborted();
  if (options.authorize?.() === false) throw new WorkbookError("permission-denied", "The caller no longer has access to this workbook edit.");
}

/** @param workbook - Native editing and staging ports.
 * @param request - Atomic commands at the captured workbook revision.
 * @param caller - Current authorization and cancellation.
 * @returns A candidate, with advisory validation when a calculation draft was needed. */
export async function prepareWorkbookEdit(
  workbook: Pick<WorkbookSession, "prepare"> & Partial<Pick<WorkbookSession, "beginStagedEdit">>,
  request: WorkbookEdit,
  caller: Pick<WorkbookCommitOptions, "signal" | "authorize"> = {}
): Promise<WorkbookStagedCandidate> {
  assertWorkbookCommitCaller(caller);
  try { return { candidate: workbook.prepare(request) }; }
  catch (error) {
    if (!(error instanceof WorkbookPredicateCalculationRequired || error instanceof WorkbookMergeCalculationRequired) || !workbook.beginStagedEdit) throw error;
  }
  const { commands, ...identity } = request;
  const staged = workbook.beginStagedEdit(identity, caller);
  try {
    await staged.append(commands);
    return staged.prepare();
  } finally { staged.discard(); }
}

/** @param id - Externally supplied idempotency identity. */
export function checkOperationId(id: string): void {
  if (typeof id !== "string" || id.trim() === "" || id.length > 256) {
    throw new WorkbookError("invalid-input", "Provide a nonempty operation identity up to 256 characters.");
  }
}

/** @returns An actionable write conflict. */
export function staleRevision(): WorkbookError {
  return new WorkbookError("stale-revision", "The workbook changed since this edit was prepared. Read the current revision before retrying.");
}

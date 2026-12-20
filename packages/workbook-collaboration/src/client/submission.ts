import { WorkbookError, type WorkbookReceipt } from "@quirekit/workbook";
import { workbookRoomBytes } from "../room/log";
import { assertWorkbookRoomRequestSize } from "../room/request";
import type { WorkbookRoomEdit, WorkbookRoomOperation, WorkbookRoomOutcome } from "../room/types";
import type { createWorkbookRoomReplica } from "./replica";
import type { WorkbookRoomTransport } from "./types";

/** @param transport - Authenticated room writer.
 * @param replica - Local reader of the same ordered log.
 * @returns Confirmed submissions whose receipts become visible at their installed sequence. */
export function createWorkbookRoomSubmissions(transport: WorkbookRoomTransport, replica: ReturnType<typeof createWorkbookRoomReplica>) {
  const accepted = new Map<string, WorkbookRoomOutcome & {
    kind: WorkbookRoomOperation["kind"];
    candidate?: Pick<WorkbookRoomEdit, "acceptValidationWarnings" | "rebaseLiterals"> & { id: string };
  }>();
  let acknowledgedSequence = 0;
  replica.workbook().onClose(() => accepted.clear());

  /** @param sequence - Room entry that has already committed, omitted for an explicit reconnect.
   * @returns Completion once calculation and publication have caught up. */
  async function synchronize(sequence?: number): Promise<void> {
    // A broken connection or a failed local calculation leaves the cursor at the last installed entry.
    // Retry only that read. Permission loss, invalid patches and closed sessions remain terminal.
    const attempts = sequence === undefined ? 1 : 2;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try { await replica.refresh(); break; }
      catch (cause) {
        if (replica.isClosed() || cause instanceof WorkbookError && cause.code !== "calculation-failed") throw cause;
        if (attempt < attempts) continue;
        // An unsuccessful reconnect must not turn a confirmed edit back into a request to submit it again.
        if (sequence === undefined && replica.hasApplied(acknowledgedSequence)) throw cause;
        throw new Error("这次操作已保存。请重新连接，无需重复操作。", { cause });
      }
    }
    if (!replica.hasApplied(sequence ?? acknowledgedSequence)) throw new WorkbookError("stale-revision", "The workbook receipt has not reached this replica.");
  }

  /** @param operation - Authorized request with a stable operation ID.
   * @param candidateId - Local handle bound to the exact prepared commands and basis.
   * @returns Confirmed receipt after applying the corresponding journal entry. */
  async function submit(operation: WorkbookRoomOperation, candidateId?: string): Promise<WorkbookReceipt> {
    const { kind, operationId } = operation;
    const known = accepted.get(operationId);
    if (kind === "edit" && candidateId && known?.candidate?.id === candidateId) {
      if (known.candidate.acceptValidationWarnings !== operation.acceptValidationWarnings || known.candidate.rebaseLiterals !== operation.rebaseLiterals) {
        throw new WorkbookError("operation-conflict", "This operation identity already belongs to a different request.");
      }
      if (!replica.hasApplied(known.sequence)) await synchronize(known.sequence);
      return known.receipt;
    }
    assertWorkbookRoomRequestSize(workbookRoomBytes(operation));
    const response = await transport.submit(operation);
    if (replica.isClosed()) throw new WorkbookError("closed", "The workbook room client is closed.");
    const receipt = Object.freeze({ ...response.receipt, operationId });
    acknowledgedSequence = Math.max(acknowledgedSequence, response.sequence);
    // Retain the acknowledgement across disconnects without retaining a second copy of pasted cells.
    accepted.set(operationId, { kind, sequence: response.sequence, receipt,
      ...(kind === "edit" && candidateId && { candidate: { id: candidateId,
        acceptValidationWarnings: operation.acceptValidationWarnings, rebaseLiterals: operation.rebaseLiterals } }) });
    await synchronize(response.sequence);
    return receipt;
  }

  return {
    submit,
    /** @returns A single read, preserving pending acknowledgements if the room is still offline. */
    refresh() { return synchronize(); },
    /** @param id - Logical operation ID. @returns Whether the authority already owns the ID. */
    has(id: string) { return accepted.has(id); },
    /** @param id - Logical operation ID. @returns The receipt when its effects are readable in this workbook. */
    get(id: string) {
      const entry = accepted.get(id);
      return entry && replica.hasApplied(entry.sequence) ? entry : undefined;
    }
  };
}

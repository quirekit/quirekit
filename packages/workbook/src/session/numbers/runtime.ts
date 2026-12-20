import { WorkbookError } from "../../model/error";
import type { WorkbookSessionEditOptions } from "../edit/types";
import { workbookEditFingerprint } from "../fingerprint";
import type { createWorkbookHistory } from "../history";
import { assertWorkbookCommitCaller, checkOperationId, staleRevision } from "../request";
import type { WorkbookReceipt, WorkbookRevisionEvent } from "../types";
import { numberEditSize, prepareNumbers } from "./prepare";
import type { WorkbookNumberRequest, WorkbookNumberOptions, WorkbookNumberPatch } from "./types";

const maximumHistoryBytes = 128 * 1024 * 1024;

/** @param ports - Single-writer access to the local authority. @param history - Shared undo and redo cursor.
 * @param receipts - Session identities for operations without a sparse draft.
 * @param reserved - Earlier candidate or staged identity. @returns Packed local edit and history operations. */
export function createNumberEdits(ports: WorkbookSessionEditOptions, history: ReturnType<typeof createWorkbookHistory>,
  receipts: Map<string, { fingerprint: string; receipt: WorkbookReceipt }>, reserved: (id: string) => boolean) {
  const { workbook, enqueue, assertOpen, draftSource } = ports;
  return {
    /** @param input - Rectangle and local numeric operation. @param options - Lifetime and progress.
     * @returns One receipt after the full operation, or its previous successful result. */
    async apply(input: WorkbookNumberRequest, options: WorkbookNumberOptions = {}): Promise<WorkbookReceipt> {
      // Retain only the public arguments. Caller-supplied history buffers must never enter the replay path.
      const { operationId, baseRevision, operation, operand } = input;
      const target = Object.freeze({ ...input.target });
      const request = { operationId, baseRevision, target, operation, operand } as WorkbookNumberRequest;
      const caller = { ...options };
      checkOperationId(operationId);
      const size = numberEditSize(request);
      // Retrying the same validated preview needs only its identity, without keeping even the first and last values.
      const fingerprint = "numbers:" + workbookEditFingerprint(request.operation === "paste"
        ? { operationId, baseRevision, target, operation, operand: request.operand.id } : request);
      return enqueue(async () => {
        assertOpen();
        assertWorkbookCommitCaller(caller);
        const saved = receipts.get(operationId);
        if (saved?.fingerprint === fingerprint) return saved.receipt;
        /** Recheck grants after each yield and before publishing the staged calculation. */
        function check(): void {
          assertOpen();
          if (saved || reserved(operationId) || history.has(operationId)) {
            throw new WorkbookError("operation-conflict", "This identity already belongs to another workbook operation.");
          }
          if (baseRevision !== workbook.revision) throw staleRevision();
          draftSource.authorize([target]);
          assertWorkbookCommitCaller(caller);
        }
        check();
        if (history.retainedNumberBytes() + size * 16 > maximumHistoryBytes) {
          throw new WorkbookError("resource-limit", "批量调整的撤销记录已达内存上限。请保存副本后重新打开。");
        }
        const patch = await prepareNumbers(workbook.store, request, check, caller.progress);
        return workbook.publishNumbers("commit", operationId, patch, check, ({ receipt }) => {
          history.record(patch, receipt);
          receipts.set(operationId, { fingerprint, receipt });
        }, caller.calculationProgress);
      });
    },
    /** @param kind - Undo or redo. @param id - History operation identity. @param patch - Trusted inverse or forward values.
     * @param record - Advances the shared history cursor. @returns Canonical receipt at the current revision. */
    async move(kind: "undo" | "redo", id: string, patch: WorkbookNumberPatch, record: (event: WorkbookRevisionEvent) => void) {
      const check = () => { assertOpen(); draftSource.authorize([patch.numericRange]); };
      await prepareNumbers(workbook.store, patch, check);
      return workbook.publishNumbers(kind, id, patch, check, record);
    }
  };
}

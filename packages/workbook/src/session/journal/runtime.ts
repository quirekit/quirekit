import { WorkbookError } from "../../model/error";
import { createWorkbookDraftView, projectWorkbookDraft } from "../inspect";
import type { openWorkbookPublication } from "../publication/runtime";
import { assertWorkbookCommitCaller, checkOperationId, staleRevision } from "../request";
import type { WorkbookSession } from "../types";
import { assertWorkbookJournalBasis } from "./basis";
import { reverseWorkbookDraft } from "./inverse";
import type { WorkbookJournal, WorkbookJournalEntry, WorkbookJournalOptions } from "./types";

/**
 * Binds trusted history and replay to the local session's canonical writer.
 * @param session - Public session whose identity and lifecycle the journal shares.
 * @param workbook - Current workbook publication state.
 * @param enqueue - Writer lane shared by local and journal operations.
 * @param assertOpen - Checks that the session can still publish.
 * @param resetHistory - Clears pre-restoration undo and redo targets in the local session.
 * @param options - Source calculation and appearance.
 * @param beginStagedEdit - Trusted constructor sharing the native candidate ledger.
 * @param persist - Optional synchronous durability hook for new history operations.
 * @returns Journal methods and their associated workbook session.
 */
export function attachWorkbookJournal(
  session: WorkbookSession,
  workbook: Awaited<ReturnType<typeof openWorkbookPublication>>,
  enqueue: <Result>(run: () => Promise<Result>) => Promise<Result>,
  assertOpen: () => void,
  resetHistory: () => void,
  options: WorkbookJournalOptions,
  beginStagedEdit: WorkbookJournal["beginStagedEdit"],
  persist: WorkbookJournalOptions["persist"],
  changeFillMode: WorkbookJournal["changeFillMode"]
): WorkbookJournal {
  /** @param entry - Confirmed transaction whose version, namespace and operation identity must match the journal. */
  function checkEntry(entry: WorkbookJournalEntry): void {
    if (entry.version !== 1 || entry.workbookId !== session.id || !["commit", "undo", "redo"].includes(entry.kind)) {
      throw new WorkbookError("invalid-input", "The journal entry belongs to a different workbook or protocol version.");
    }
    checkOperationId(entry.receipt.operationId);
  }

  return Object.freeze<WorkbookJournal>({
    session,
    beginStagedEdit,
    changeFillMode,
    async projectDraft(checkpoint, caller = {}) {
      const entry = structuredClone(checkpoint);
      let open = true;
      /** Keeps the private view on its reviewed authority basis and caller lifetime. */
      function check(): void {
        assertOpen();
        assertWorkbookCommitCaller(caller);
        if (!open) throw new WorkbookError("closed", "The private workbook view is closed.");
        if (entry.receipt.baseRevision !== workbook.revision) throw staleRevision();
      }
      check();
      checkEntry(entry);
      if (entry.kind !== "commit" || entry.checkpoint) throw new WorkbookError("invalid-input", "Only draft patches can be projected.");
      assertWorkbookJournalBasis(workbook, entry.draft, true);
      const detached = await projectWorkbookDraft(workbook, options, check, () => null, entry.draft, check, { replay: entry.receipt });
      return Object.freeze({ view: createWorkbookDraftView(detached, check, session.sortRestriction),
        close() {
          if (!open) return;
          open = false;
          detached.calculation.close();
        }
      });
    },
    replay(entry) {
      const saved = structuredClone(entry);
      return enqueue(async () => {
        assertOpen();
        checkEntry(saved);
        if (saved.receipt.baseRevision !== workbook.revision) throw staleRevision();
        if (saved.checkpoint) return workbook.restore(saved.kind, saved.receipt.operationId, saved.checkpoint, assertOpen, resetHistory, { replay: saved.receipt });
        if (saved.receipt.restoredFromRevision !== undefined) throw new WorkbookError("invalid-input", "A restoration requires its historical checkpoint.");
        assertWorkbookJournalBasis(workbook, saved.draft, saved.kind === "commit");
        return workbook.publish(saved.kind, saved.receipt.operationId, saved.draft, assertOpen, () => undefined, { replay: saved.receipt });
      });
    },
    restore(target, kind, operationId, baseRevision, caller = {}) {
      const checkpoint = structuredClone(target);
      return enqueue(async () => {
        assertOpen();
        checkOperationId(operationId);
        if (baseRevision !== workbook.revision) throw staleRevision();
        /** Checks the session lifetime and host grant before and after asynchronous calculation. */
        function authorize(): void { assertOpen(); assertWorkbookCommitCaller(caller); }
        authorize();
        return workbook.restore(kind, operationId, checkpoint, authorize, resetHistory, { persist });
      });
    },
    reviseHistory(entry, direction, operationId, baseRevision, caller = {}) {
      const original = structuredClone(entry);
      return enqueue(async () => {
        assertOpen();
        checkEntry(original);
        checkOperationId(operationId);
        if (original.checkpoint || original.kind !== "commit" || original.receipt.baseRevision >= original.receipt.revision
          || (direction !== "undo" && direction !== "redo")) throw new WorkbookError("invalid-input", "Select a committed workbook edit to reverse.");
        if (baseRevision !== workbook.revision) throw staleRevision();
        assertWorkbookCommitCaller(caller);
        const draft = direction === "undo" ? reverseWorkbookDraft(original.draft) : original.draft;
        assertWorkbookJournalBasis(workbook, draft);
        return workbook.publish(direction, operationId, draft, () => assertWorkbookCommitCaller(caller), () => undefined, { persist });
      });
    }
  });
}

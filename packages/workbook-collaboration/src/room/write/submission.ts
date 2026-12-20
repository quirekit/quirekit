import type { RoomRuntime } from "@quirekit/collab-service";
import { WorkbookError, type WorkbookJournalEntry } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { assertWorkbookHistoryScopes, canRebaseWorkbookLiterals } from "../conflicts";
import { workbookRoomHistoryEntry } from "../history";
import { assertWorkbookRoomCursor, workbookRoomBytes, workbookRoomIntervening, workbookRoomRecord, workbookRoomRevisionLimit } from "../log";
import { captureWorkbookOperation } from "../request";
import type { WorkbookRoomOperation, WorkbookRoomOptions, WorkbookRoomOutcome, WorkbookRoomRevision } from "../types";
import { readWorkbookRoomCheckpoint } from "../versions/checkpoint";
import { workbookRoomAdmissionFailure } from "./errors";
import type { WorkbookRoomSubmissionState, WorkbookRoomWriteContext } from "./types";

/** @param options - Trusted room settings. @param baselineRevision - Owner checkpoint used to validate incoming cursors.
 * @param runtime - Serialized command lane. @param state - Durable writer, permission and history services.
 * @returns Room operations that use the shared journal and publish one durable receipt. */
export function createWorkbookRoomSubmission(options: WorkbookRoomOptions, baselineRevision: number,
  runtime: RoomRuntime<WorkbookRoomRevision>, state: WorkbookRoomSubmissionState) {
  const { id, store } = options;
  const { journal, head, assertOwner, requireReader, drafts, finalizations, history, protections,
    setActive, commitEdit, persist, publishAccepted } = state;
  const { session } = journal;

  /** @param actor - Authenticated owner. @param sequence - Earlier position in the durable room log.
   * @param kind - New restore or its history move. @param operationId - Engine operation identity.
   * @param saved - Original target for a redo. @returns Completion after authoritative restoration. */
  async function restore(actor: string, sequence: number, kind: WorkbookJournalEntry["kind"], operationId: string,
    saved?: WorkbookJournalEntry["checkpoint"]): Promise<void> {
    /** @returns Whether the current grant permits installation of a whole workbook. */
    function authorized(): boolean {
      assertOwner();
      const grant = requireReader(actor);
      return grant.writable && grant.restoreVersions === true;
    }
    if (!authorized()) throw new WorkbookError("permission-denied", "当前成员没有恢复整个工作簿的权限。");
    const target = saved ?? await readWorkbookRoomCheckpoint(store, id, sequence, options.workbook?.appearance);
    if (workbookRoomBytes(target) > workbookRoomRevisionLimit) throw new WorkbookError("resource-limit", "此版本超出协作恢复限额，可以下载副本。");
    await journal.restore(target, kind, operationId, head().revision, { authorize: authorized });
  }

  /** @param operationId - Engine operation identity. @returns A receipt that changes only room metadata. */
  function metadataEntry(operationId: string): WorkbookJournalEntry {
    return { version: 1, workbookId: session.id, kind: "commit", draft: { changes: [], ranges: [], risk: "policy" },
      receipt: { operationId, baseRevision: head().revision, revision: head().revision, changedCells: 0 } };
  }

  /** @param actor - Verified reader. @param operationId - Author-scoped identity.
   * @param request - Canonical request including the original cursor and review options.
   * @returns Only a previously saved outcome for this exact operation. */
  function recorded(actor: string, operationId: string, request: string): WorkbookRoomOutcome | null {
    const previous = store.lookup(id, actor, operationId);
    if (!previous) return null;
    if (previous.request !== request) throw new WorkbookError("operation-conflict", "This operation identity already belongs to a different request.");
    return { sequence: previous.sequence, receipt: previous.entry.receipt };
  }

  /** @param actor - Authenticated seat after reconnect. @param input - Original operation, never resubmitted.
   * @returns A durable match after earlier in-flight submissions have settled. */
  async function lookupReceipt(actor: string, input: WorkbookRoomOperation): Promise<WorkbookRoomOutcome | null> {
    const { operation, request, bytes } = captureWorkbookOperation(input);
    return runtime.admit(bytes, async () => {
      assertOwner();
      requireReader(actor);
      return recorded(actor, operation.operationId, request);
    }, workbookRoomAdmissionFailure);
  }

  /** @param actor - Verified seat. @param input - Authored room operation.
   * @returns Durable result from the room's serialized write lane. */
  async function submit(actor: string, input: WorkbookRoomOperation): Promise<WorkbookRoomOutcome> {
    const { operation, request, bytes } = captureWorkbookOperation(input);
    return runtime.admit(bytes, async () => {
      assertOwner();
      const grant = requireReader(actor);
      const previous = recorded(actor, operation.operationId, request);
      if (previous) return previous;
      if (operation.kind === "finalize" && !options.finalization) throw new WorkbookError("command-unavailable", "此协作宿主尚未启用定稿。");
      if (!grant.writable && !(operation.kind === "finalize" && operation.action.kind === "confirm")) {
        throw new WorkbookError("permission-denied", "This participant can view the workbook.");
      }
      assertWorkbookRoomCursor(store, id, baselineRevision, head(), operation.basis);
      if (operation.kind === "finalize" && operation.action.kind === "confirm" && operation.basis.sequence < operation.action.sequence) throw stale();
      if ((operation.kind === "restore" || operation.kind === "protect" || operation.kind === "staged-edit" || operation.kind === "fill-mode"
        || operation.kind === "finalize" && operation.action.kind !== "confirm")
        && operation.basis.sequence !== head().sequence) throw stale();
      if (operation.basis.revision !== head().revision && (operation.kind !== "edit"
        || !canRebaseWorkbookLiterals(operation, workbookRoomIntervening(store, id, operation.basis.sequence, head().sequence),
          Boolean(options.workbook?.commands?.setCells)))) throw stale();

      const context: WorkbookRoomWriteContext = { actorId: actor, request, operation };
      setActive(context);
      try {
        const engineId = uuidv4();
        if (operation.kind === "edit") {
          await commitEdit(operation, engineId);
        } else if (operation.kind === "fill-mode") {
          const previous = store.lookup(id, actor, operation.previousOperationId);
          if (!previous || previous.sequence !== head().sequence || previous.entry.kind !== "commit" || !previous.entry.draft.fill) {
            throw new WorkbookError("operation-conflict", "这次填充已失效，请重新拖动填充。");
          }
          const source = workbookRoomHistoryEntry(previous);
          context.fillBasis = { previous: previous.sequence, baseRevision: source.receipt.baseRevision };
          await journal.changeFillMode({ ...operation, operationId: engineId, previousOperationId: previous.entry.receipt.operationId,
            baseRevision: head().revision }, source.draft, { acceptValidationWarnings: operation.acceptValidationWarnings });
        } else if (operation.kind === "staged-edit") {
          const candidateId = drafts.prepare(actor, operation);
          await session.commit(candidateId, { acceptValidationWarnings: operation.acceptValidationWarnings, authorize: () => {
            assertOwner();
            return requireReader(actor).writable;
          } });
        } else if (operation.kind === "protect") {
          if (!grant.manageProtectedRanges) throw new WorkbookError("permission-denied", "当前成员没有管理区域保护的权限。");
          const changes = protections.plan(operation.action, engineId, (range, adding) => {
            if (adding && !session.worksheets().some(sheet => sheet.id === range.sheetId)) {
              throw new WorkbookError("unknown-sheet", "找不到要保护的工作表。");
            }
            if (grant.authorizeWrite?.([range]) === false) throw new WorkbookError("permission-denied", "当前成员无法管理此区域的保护。");
          });
          persist(metadataEntry(engineId), changes);
        } else if (operation.kind === "finalize") {
          if (operation.action.kind === "restore") {
            finalizations.plan(operation.action, grant, head().revision);
            await restore(actor, operation.action.sequence, "commit", engineId);
          } else persist(metadataEntry(engineId));
        } else if (operation.kind === "restore") {
          await restore(actor, operation.sequence, "commit", engineId);
        } else {
          const target = history.target(actor, operation.kind);
          if (!target) throw new WorkbookError("invalid-input", "There is no author edit to reverse in this direction.");
          const original = workbookRoomRecord(store, id, target.sequence);
          assertWorkbookHistoryScopes(original, workbookRoomIntervening(store, id, target.reversedAt, head().sequence), actor);
          context.original = original.sequence;
          if (original.entry.checkpoint) {
            const reversed = workbookRoomRecord(store, id, target.reversedAt);
            if (head().revision !== reversed.entry.receipt.revision) {
              throw new WorkbookError("operation-conflict", "工作簿在恢复后已被编辑，请从历史版本重新预览要恢复的内容。");
            }
            if (original.finalization?.kind === "restore") {
              context.finalization = finalizations.reverse(original.finalization, operation.kind);
            }
            await restore(actor, original.sequence - 1, operation.kind, engineId, operation.kind === "redo" ? original.entry.checkpoint : undefined);
          } else {
            if (operation.kind === "undo" && original.entry.receipt.axisSplices?.length) {
              context.undoProtection = workbookRoomRecord(store, id, target.reversedAt).protectionChanges ?? [];
            }
            await journal.reviseHistory(workbookRoomHistoryEntry(original), operation.kind, engineId, head().revision);
          }
        }
        return publishAccepted(context);
      } catch (error) {
        // A crash after a durable append is recoverable from the saved receipt by a new owner.
        if (context.saved) runtime.retire();
        throw error;
      } finally { setActive(undefined); }
    }, workbookRoomAdmissionFailure);
  }

  return { submit, lookupReceipt };
}

/** @returns Rejected command requiring renewed selection and review. */
function stale(): WorkbookError { return new WorkbookError("stale-revision", "The workbook changed. Refresh the selection and review the edit again."); }

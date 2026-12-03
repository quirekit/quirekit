import { WorkbookError, WorkbookValidationError, type WorkbookCandidateView, type WorkbookCommitOptions,
  type WorkbookEdit, type WorkbookJournalDraftProjection, type WorkbookReceipt, type WorkbookStagedEdit } from "@quirekit/workbook";
import type { WorkbookRoomDraftResult } from "../room/draft/types";
import type { WorkbookRoomCursor, WorkbookRoomStagedCommit } from "../room/types";
import type { createWorkbookRoomReplica } from "./replica";
import type { WorkbookRoomTransport } from "./types";

/** Sealed authority checkpoint held during review and exact retries. */
interface Prepared {
  /** Candidate identity, author operation, and reviewed room clock. */
  readonly operation: WorkbookRoomStagedCommit;
  /** Preview patch retained only for read-only inspection. */
  readonly checkpoint: WorkbookRoomDraftResult["checkpoint"];
}

/** @param replica - Confirmed browser projection. @param stage - Bound authenticated private protocol.
 * @param submit - Existing durable commit and catch-up path.
 * @returns Authoritative staged transactions with detached browser queries. */
export function createWorkbookRoomDraftClient(
  replica: ReturnType<typeof createWorkbookRoomReplica>, stage: NonNullable<WorkbookRoomTransport["stage"]>,
  submit: (operation: WorkbookRoomStagedCommit) => Promise<WorkbookReceipt>
) {
  const open = new Map<string, () => void>();
  const prepared = new Map<string, Prepared>();
  let inspecting = false;

  /** @param at - Reviewed clock. @param caller - Lifetime and grant for the current action. */
  function assertCurrent(at: WorkbookRoomCursor, caller: WorkbookCommitOptions): void {
    caller.signal?.throwIfAborted();
    const state = replica.state();
    if (!state.writable || caller.authorize?.() === false) {
      throw new WorkbookError("permission-denied", "The workbook client cannot access this draft.");
    }
    if (state.cursor.sequence !== at.sequence || state.cursor.revision !== at.revision) {
      throw new WorkbookError("stale-revision", "The room changed. Read the current workbook before continuing the draft.");
    }
  }

  /** @param basis - Draft's original clock. @param operationId - Its author-scoped identity. */
  function discardRemote(basis: WorkbookRoomCursor, operationId: string): void {
    void stage({ kind: "discard", basis, operationId }).catch(() => undefined);
  }

  /** @param request - Logical task at the confirmed revision. @param caller - Trusted lifetime and grants.
   * @returns Staged handle whose mutations compile only at the authority. */
  function begin(request: Omit<WorkbookEdit, "commands">, caller: WorkbookCommitOptions = {}): WorkbookStagedEdit {
    const { operationId, baseRevision } = request;
    const basis = replica.state().cursor;
    assertCurrent({ ...basis, revision: baseRevision }, caller);
    let closed = false, busy = false, sent = false;
    let projection: WorkbookJournalDraftProjection | undefined;
    let latest: WorkbookRoomDraftResult | undefined;

    /** Releases the detached browser calculator as the next stage is installed or the task settles. */
    function release(): void {
      const prior = projection;
      projection = undefined;
      try { prior?.close(); } catch { /* A private view cannot affect the live replica. */ }
    }

    /** Releases both sides of this unsealed task. */
    function discard(): void {
      if (closed) return;
      finish();
      if (sent) discardRemote(basis, operationId);
    }

    /** Transfers the draft away from this planning handle and releases its view. */
    function finish(): void {
      closed = true;
      latest = undefined;
      caller.signal?.removeEventListener("abort", discard);
      open.delete(operationId);
      release();
    }

    /** Guards stale responses and callers holding a private calculator. */
    function assertOpen(): void {
      assertCurrent(basis, caller);
      if (closed) throw new WorkbookError("closed", "The staged workbook edit is closed.");
    }

    /** @returns The latest installed stage, never a partial result. */
    function ready() {
      if (busy) throw new WorkbookError("resource-limit", "Wait for the current workbook group to finish.");
      try { assertOpen(); } catch (error) { discard(); throw error; }
      if (!latest || !projection) throw new WorkbookError("invalid-input", "Add a command before using the staged edit.");
      return { latest, projection };
    }

    open.set(operationId, discard);
    caller.signal?.addEventListener("abort", discard, { once: true });
    return Object.freeze<WorkbookStagedEdit>({
      async append(commands) {
        if (busy) throw new WorkbookError("resource-limit", "Wait for the current workbook group to finish.");
        busy = true;
        try {
          assertOpen();
          const step = (latest?.step ?? 0) + 1;
          sent = true;
          const next = await stage({ kind: "append", basis, operationId, step, commands });
          assertOpen();
          if (!next || next.step !== step || next.basis?.sequence !== basis.sequence || next.basis.revision !== basis.revision
            || next.checkpoint?.candidate.baseRevision !== basis.revision) {
            throw new WorkbookError("stale-revision", "The room returned a draft for a different starting point.");
          }
          release();
          projection = await replica.draftJournal().projectDraft(next.checkpoint.entry, {
            signal: caller.signal, authorize: () => { assertOpen(); return true; }
          });
          assertOpen();
          latest = next;
          return next.checkpoint.step;
        } catch (error) {
          if (closed) release();
          else discard();
          throw error;
        } finally { busy = false; }
      },
      inspect(read) {
        const current = ready().projection;
        const value = read(current.view);
        assertOpen();
        return value;
      },
      prepare() {
        const { checkpoint } = ready().latest;
        const candidate = Object.freeze({ ...checkpoint.candidate, operationId });
        prepared.set(candidate.id, { operation: { kind: "staged-edit", stageId: candidate.id, basis, operationId }, checkpoint });
        finish();
        const warning = checkpoint.warning;
        return { candidate, ...(warning && { validationWarning: new WorkbookValidationError(warning.issues, warning.count, false) }) };
      },
      discard
    });
  }

  return {
    begin,
    /** @param operationId - Logical room write identity. @returns Whether a private draft owns it. */
    owns(operationId: string): boolean {
      return open.has(operationId) || [...prepared.values()].some(item => item.operation.operationId === operationId);
    },
    /** @param id - Sealed candidate. @param caller - Current submission options.
     * @returns Exact room submission when the candidate belongs to staging. */
    commit(id: string, caller: WorkbookCommitOptions) {
      const entry = prepared.get(id);
      if (!entry) return;
      return submit({ ...entry.operation, ...(caller.acceptValidationWarnings && { acceptValidationWarnings: true }) });
    },
    /** @param id - Staged candidate. @param read - Queries for the private view. @param caller - Current grants.
     * @returns Inspection promise when the candidate belongs to staging. */
    inspect<Result>(id: string, read: (view: WorkbookCandidateView) => Result | Promise<Result>, caller: WorkbookCommitOptions) {
      const entry = prepared.get(id);
      if (!entry) return;
      return inspectPrepared(entry, read, caller);
    },
    /** @param id - Room checkpoint. @returns Whether staging owned and discarded it. */
    cancel(id: string): boolean {
      const entry = prepared.get(id);
      if (!entry) return false;
      prepared.delete(id);
      discardRemote(entry.operation.basis, entry.operation.operationId);
      return true;
    },
    /** Discards active planning resources and retained review handles. */
    close(): void {
      for (const discard of open.values()) discard();
      for (const { operation } of prepared.values()) discardRemote(operation.basis, operation.operationId);
      prepared.clear();
    }
  };

  /** @param entry - Exact review patch. @param read - Authorized reads. @param caller - Current grants. @returns Isolated result. */
  async function inspectPrepared<Result>(entry: Prepared, read: (view: WorkbookCandidateView) => Result | Promise<Result>, caller: WorkbookCommitOptions) {
    const { basis, stageId } = entry.operation;
    /** @returns Whether this caller still owns the private patch. */
    function authorize(): boolean { assertCurrent(basis, caller); return prepared.get(stageId) === entry; }
    if (inspecting) throw new WorkbookError("resource-limit", "Wait for the current workbook draft inspection.");
    inspecting = true;
    let projection: WorkbookJournalDraftProjection | undefined;
    try {
      projection = await replica.draftJournal().projectDraft(entry.checkpoint.entry, { signal: caller.signal, authorize });
      const result = await read(projection.view);
      if (!authorize()) throw new WorkbookError("unknown-candidate", "The room draft was discarded.");
      return result;
    } finally {
      try { projection?.close(); } finally { inspecting = false; }
    }
  }
}

import { WorkbookError, type WorkbookJournal, type WorkbookJournalStagedEdit } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { workbookRoomBytes, workbookRoomRevisionLimit } from "../log";
import { assertWorkbookRoomRequestSize } from "../request";
import type { WorkbookRoomCursor, WorkbookRoomStagedCommit } from "../types";
import type { WorkbookRoomDraftRequest, WorkbookRoomDraftResult } from "./types";

/** Maximum private calculators retained by a single room. */
export const workbookRoomDraftLimit = 4;
const expireAfter = 10 * 60 * 1_000;

/** Private native transaction and its last acknowledged checkpoint. */
interface Entry {
  /** Room clock when the task began. */
  readonly basis: WorkbookRoomCursor;
  /** Shared native planner and calculator. */
  readonly draft: WorkbookJournalStagedEdit;
  /** Timer that frees the detached calculator after inactivity. */
  timer?: ReturnType<typeof setTimeout>;
  /** Serialized byte cost of all accepted groups. */
  bytes: number;
  /** The last exact server response is retained for idempotent retries. */
  latest?: { readonly request: string; readonly result: WorkbookRoomDraftResult };
  /** Native candidate exists only after a commit has been requested. */
  candidateId?: string;
}

/** @param journal - Current authoritative planner and publisher. @param head - Room order before or after a commit.
 * @returns Draft registry used exclusively in the room writer lane. */
export function createWorkbookRoomDraftRegistry(journal: WorkbookJournal, head: () => WorkbookRoomCursor) {
  const entries = new Map<string, Entry>();

  /** @param key - Authenticated actor and logical request. */
  function drop(key: string): void {
    const entry = entries.get(key);
    if (!entry) return;
    entries.delete(key);
    clearTimeout(entry.timer);
    if (entry.candidateId) journal.session.cancel(entry.candidateId);
    else entry.draft.discard();
  }

  /** @param at - Starting clock whose equality must include permission-only operations. */
  function assertCurrent(at: WorkbookRoomCursor): void {
    if (!sameClock(at, head())) {
      throw new WorkbookError("stale-revision", "The room changed. Read the current workbook before preparing the draft again.");
    }
  }

  /** @param key - Only the timer for this entry can discard it. @param entry - Current room draft. */
  function renew(key: string, entry: Entry): void {
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => { if (entries.get(key) === entry) drop(key); }, expireAfter);
  }

  return {
    /** @param actor - Room writer currently owning the lane. @param input - Bounded private request.
     * @param request - Canonical bytes for replay identity. @param bytes - Cost of this staged group.
     * @returns The checked checkpoint for an append, or null for discard. */
    async stage(actor: string, input: WorkbookRoomDraftRequest, request: string, bytes: number): Promise<WorkbookRoomDraftResult | null> {
      const key = draftKey(actor, input.operationId);
      let entry = entries.get(key);
      if (input.kind === "discard") {
        if (entry && sameClock(entry.basis, input.basis)) drop(key);
        return null;
      }
      assertCurrent(input.basis);
      if (entry && !sameClock(entry.basis, input.basis)) throw new WorkbookError("stale-revision", "The workbook draft expired.");
      if (entry?.candidateId) throw new WorkbookError("operation-conflict", "This workbook draft has already been submitted.");
      const latest = entry?.latest;
      if (latest && input.step === latest.result.step) {
        if (request !== latest.request) throw new WorkbookError("operation-conflict", "This staged group received different commands.");
        try { entry!.draft.inspect(() => undefined); }
        catch (error) { drop(key); throw error; }
        return structuredClone(latest.result);
      }
      if (input.step !== (latest?.result.step ?? 0) + 1) {
        throw new WorkbookError("stale-revision", "The preceding draft checkpoint is missing. Start a new request.");
      }
      try {
        assertWorkbookRoomRequestSize((entry?.bytes ?? 0) + bytes);
        if (!entry) {
          const draft = journal.beginStagedEdit({ operationId: uuidv4(), baseRevision: input.basis.revision },
            { authorize: () => { assertCurrent(input.basis); return true; } });
          entry = { basis: input.basis, draft, bytes: 0 };
          entries.set(key, entry);
        }
        // Only an installed, validated checkpoint can be inspected by the requesting replica.
        clearTimeout(entry.timer);
        await entry.draft.append(input.commands);
        const result = { step: input.step, basis: input.basis, checkpoint: entry.draft.checkpoint() };
        if (workbookRoomBytes(result) > workbookRoomRevisionLimit) {
          throw new WorkbookError("resource-limit", "The workbook draft exceeds the room synchronization limit.");
        }
        entry.latest = { request, result };
        entry.bytes += bytes;
        renew(key, entry);
        return structuredClone(result);
      } catch (error) { drop(key); throw error; }
    },
    /** @param actor - Authenticated approving author. @param operation - Latest review identity.
     * @returns A native candidate retained across a rejected validation warning or otherwise retryable failure. */
    prepare(actor: string, operation: WorkbookRoomStagedCommit): string {
      assertCurrent(operation.basis);
      const entry = entries.get(draftKey(actor, operation.operationId));
      if (!entry || !sameClock(entry.basis, operation.basis) || entry.latest?.result.checkpoint.candidate.id !== operation.stageId) {
        throw new WorkbookError("unknown-candidate", "The approved workbook draft is unavailable. Prepare the edit again.");
      }
      return entry.candidateId ??= entry.draft.prepare().candidate.id;
    },
    /** Discards drafts based on a previous room clock. */
    invalidate(): void {
      for (const [key, entry] of entries) if (!sameClock(entry.basis, head())) drop(key);
    },
    /** Releases each uncommitted projection when the room closes. */
    close(): void { for (const key of entries.keys()) drop(key); }
  };
}

/** @param actor - Authenticated seat. @param operationId - Author's stable logical task.
 * @returns Collision-free private registry key. */
function draftKey(actor: string, operationId: string): string { return JSON.stringify([actor, operationId]); }

/** @param left - Captured authority clock. @param right - Other authority clock. @returns Strict equality. */
function sameClock(left: WorkbookRoomCursor, right: WorkbookRoomCursor): boolean {
  return left.sequence === right.sequence && left.revision === right.revision;
}

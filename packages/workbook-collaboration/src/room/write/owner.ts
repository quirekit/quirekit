import type { RoomRuntime } from "@quirekit/collab-service";
import { openWorkbookJournal, prepareWorkbookEdit, WorkbookError, type WorkbookJournalEntry } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { captureWorkbookCollectionSubmission, createWorkbookCollectionIntake, deniedWorkbookCollection } from "../collection/intake";
import type { WorkbookCollectionDraft, WorkbookCollectionGrant, WorkbookCollectionSubmission } from "../collection/types";
import { createWorkbookRoomDraftRegistry, workbookRoomDraftLimit } from "../draft/registry";
import type { WorkbookRoomDraftRequest, WorkbookRoomDraftResult } from "../draft/types";
import { createWorkbookRoomFinalizations } from "../finalization/catalog";
import { createWorkbookRoomHistory } from "../history";
import { workbookRoomBytes, workbookRoomRevision, workbookRoomRevisionLimit } from "../log";
import { createWorkbookRoomProtection } from "../protection/catalog";
import { deniedWorkbookProtection } from "../protection/permission";
import type { WorkbookRoomProtectionChange } from "../protection/types";
import { captureWorkbookRoomDraft } from "../request";
import type { WorkbookRoomBaseline, WorkbookRoomEdit, WorkbookRoomMember, WorkbookRoomOptions, WorkbookRoomOutcome, WorkbookRoomRecord, WorkbookRoomRevision } from "../types";
import { workbookRoomAdmissionFailure, workbookRoomUnavailable } from "./errors";
import { createWorkbookRoomSubmission } from "./submission";
import type { WorkbookRoomWriteContext } from "./types";

/** @param options - Trusted room configuration. @param baseline - Durable initial state and its owner term.
 * @param runtime - Admission and publication lane. @param member - Live participant grants.
 * @param requireReader - Rejects inactive or unrecognized participants.
 * @param recordPositions - Installs team selection coordinates after a record commits.
 * @returns Write authority, durable head, and room policy projection. */
export async function openWorkbookRoomWriter(options: WorkbookRoomOptions, baseline: WorkbookRoomBaseline,
  runtime: RoomRuntime<WorkbookRoomRevision>, member: (actor: string) => WorkbookRoomMember | null,
  requireReader: (actor: string) => WorkbookRoomMember, recordPositions: (entry: WorkbookJournalEntry) => void) {
  const { id, store } = options;
  let head = baseline.head;
  const history = createWorkbookRoomHistory();
  const protections = createWorkbookRoomProtection();
  const finalizations = createWorkbookRoomFinalizations();
  let active: WorkbookRoomWriteContext | undefined;
  let draftActor: string | undefined;
  /** @returns The live grant of the writer or the editor advancing a private draft. */
  function writerGrant(): WorkbookRoomMember | null {
    if (active?.collection) return active.collection();
    const actor = active?.actorId ?? draftActor;
    return actor === undefined ? null : member(actor);
  }
  const journal = await openWorkbookJournal(baseline.workbook, {
    ...options.workbook,
    stagedEditLimit: workbookRoomDraftLimit,
    isEditable: () => writerGrant()?.writable === true,
    authorizeWrite: scopes => {
      const current = writerGrant();
      if (!current?.writable || current.authorizeWrite?.(scopes) === false) return false;
      if (!current.manageProtectedRanges && protections.overlaps(scopes)) throw deniedWorkbookProtection();
      return true;
    },
    commentActor: () => {
      const current = writerGrant();
      return current?.writable ? { id: current.id, name: current.name, moderate: current.moderateComments === true } : null;
    },
    persist(entry, fillUndo) { persist(entry, undefined, fillUndo); return undefined; }
  });
  const { session } = journal;
  const intake = options.collectionForms ? createWorkbookCollectionIntake(session, store, id, member) : undefined;
  const drafts = createWorkbookRoomDraftRegistry(journal, () => head);

  /** Verifies cached state against the durable fence before using it to serve a request. */
  function assertOwner(): void {
    runtime.assertLive();
    const current = store.head(id);
    if (!current || current.term !== head.term || current.revision !== head.revision || current.sequence !== head.sequence) {
      drafts.close();
      runtime.retire();
      throw workbookRoomUnavailable();
    }
  }

  /** @param entry - Validated native transaction just before publication.
   * @param policy - Checked direct policy changes, when this is a management operation.
   * @param fillUndo - Original-to-final difference of a fill replacement, when present. */
  function persist(entry: WorkbookJournalEntry, policy?: readonly WorkbookRoomProtectionChange[], fillUndo?: WorkbookJournalEntry["draft"]): void {
    if (!active) throw workbookRoomUnavailable();
    const grant = writerGrant();
    if (!grant) throw new WorkbookError("permission-denied", "Workbook edit permission was withdrawn.");
    const operation = active.operation;
    const finalization = operation.kind === "finalize" ? finalizations.plan(operation.action, grant, head.revision) : active.finalization;
    if ((!grant.writable && finalization?.kind !== "confirm") || operation.kind === "protect" && !grant.manageProtectedRanges) {
      throw new WorkbookError("permission-denied", "Workbook edit permission was withdrawn.");
    }
    const sequence = head.sequence + 1;
    if (!Number.isSafeInteger(sequence)) throw new WorkbookError("resource-limit", "The workbook room sequence limit was reached.");
    const protectionChanges = policy ?? protections.relocate(entry.receipt.axisSplices ?? [], active.undoProtection ?? []);
    if (protectionChanges.length && !grant.manageProtectedRanges) throw deniedWorkbookProtection();
    const record: WorkbookRoomRecord = {
      sequence, actorId: grant.id, author: grant.name, entry, operationId: active.operation.operationId,
      request: active.request, acceptedAt: Date.now(), ...(active.original !== undefined && { original: active.original }),
      ...(active.fillBasis && fillUndo && { fillHistory: { ...active.fillBasis, draft: fillUndo } }),
      ...(protectionChanges.length && { protectionChanges }), ...(finalization && { finalization })
    };
    if (workbookRoomBytes(workbookRoomRevision(record)) > workbookRoomRevisionLimit) throw new WorkbookError("resource-limit", "This revision is too large to synchronize.");
    if (!store.append(id, head, record)) {
      runtime.retire();
      throw workbookRoomUnavailable();
    }
    head = { term: head.term, sequence, revision: entry.receipt.revision };
    active.saved = record;
  }

  /** @param actor - Form owner. @param draft - Confirmed selection and question options. @returns Approved description for the host catalog. */
  function describeCollection(actor: string, draft: WorkbookCollectionDraft) {
    assertOwner();
    if (!intake) throw deniedWorkbookCollection();
    return intake.describe(requireReader(actor), draft, head);
  }

  /** @param input - Respondent data without worksheet targets. @param resolve - Host's current token lookup.
   * @returns Existing or freshly committed native row receipt. */
  async function collect(input: WorkbookCollectionSubmission, resolve: () => WorkbookCollectionGrant | null): Promise<WorkbookRoomOutcome> {
    if (!intake) throw deniedWorkbookCollection();
    const { value, bytes } = captureWorkbookCollectionSubmission(input);
    return runtime.admit(bytes, async () => {
      assertOwner();
      const plan = intake.plan(value, resolve, head);
      if (plan.kind === "recorded") return plan.outcome;
      const { actorId, operation, request, writer } = plan;
      const context: WorkbookRoomWriteContext = { actorId, operation, request, collection: writer };
      active = context;
      try {
        await commitEdit(operation, uuidv4());
        return publishAccepted(context);
      } catch (error) {
        if (context.saved) runtime.retire();
        throw error;
      } finally { active = undefined; }
    }, workbookRoomAdmissionFailure);
  }

  /** @param operation - Checked batch. @param engineId - Native unique identity. @returns Completion of the existing edit transaction. */
  async function commitEdit(operation: WorkbookRoomEdit, engineId: string): Promise<void> {
    const { candidate } = await prepareWorkbookEdit(session, { operationId: engineId, baseRevision: head.revision, commands: operation.commands });
    try { await session.commit(candidate.id, { acceptValidationWarnings: operation.acceptValidationWarnings }); }
    finally { session.cancel(candidate.id); }
  }

  /** @param context - Completed writer lane. @returns Published native room receipt. */
  function publishAccepted(context: WorkbookRoomWriteContext): WorkbookRoomOutcome {
    const saved = context.saved;
    if (!saved) throw workbookRoomUnavailable();
    recordCommitted(saved);
    runtime.publish(() => structuredClone(workbookRoomRevision(saved)));
    return { sequence: saved.sequence, receipt: structuredClone(saved.entry.receipt) };
  }

  /** @param record - Durable and installed transaction affecting author history and sheet coordinates. */
  function recordCommitted(record: WorkbookRoomRecord): void {
    history.record(record);
    recordPositions(record.entry);
    protections.record(record.sequence, record.protectionChanges);
    finalizations.record(record);
    drafts.invalidate();
  }

  /** @param actor - Authenticated room member. @param input - Private stage request.
   * @returns The checked checkpoint or a discard acknowledgment. */
  async function stage(actor: string, input: WorkbookRoomDraftRequest): Promise<WorkbookRoomDraftResult | null> {
    const { value, request, bytes } = captureWorkbookRoomDraft(input);
    return runtime.admit(bytes, async () => {
      assertOwner();
      const grant = requireReader(actor);
      if (value.kind === "append") {
        if (!grant.writable) throw new WorkbookError("permission-denied", "This participant can view the workbook.");
        if (store.lookup(id, actor, value.operationId)) throw new WorkbookError("operation-conflict", "This workbook operation is already committed.");
      }
      draftActor = actor;
      try {
        const result = await drafts.stage(actor, value, request, bytes);
        assertOwner();
        if (result && !requireReader(actor).writable) throw new WorkbookError("permission-denied", "Workbook edit permission was withdrawn.");
        return result;
      } finally { draftActor = undefined; }
    }, workbookRoomAdmissionFailure);
  }

  const submission = createWorkbookRoomSubmission(options, baseline.workbook.revision, runtime, {
    journal, head: () => head, assertOwner, requireReader, drafts, finalizations, history, protections,
    setActive(context) { active = context; }, commitEdit, persist, publishAccepted
  });

  return { journal, get head() { return head; }, assertOwner, recordCommitted, ...submission, stage, describeCollection, collect, closeDrafts: drafts.close,
    history: history.available, protection: protections.state, finalizations };
}

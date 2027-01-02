import type { WorkbookRoomDraftRequest, WorkbookRoomDraftResult } from "./draft/types";
import type { RoomRuntimeOptions, RoomRuntimeState } from "@quirekit/collab-service";
import type { WorkbookCommentActor, WorkbookEdit, WorkbookFillChoice, WorkbookJournalEntry, WorkbookRange, WorkbookReceipt, WorkbookSessionOptions, WorkbookSnapshot } from "@quirekit/workbook";
import type { WorkbookRoomProtection, WorkbookRoomProtectionAction, WorkbookRoomProtectionChange } from "./protection/types";
import type { WorkbookActivityPage, WorkbookActivityQuery } from "./activity/types";
import type { WorkbookCollectionBinding, WorkbookCollectionDraft, WorkbookCollectionGrant, WorkbookCollectionSubmission } from "./collection/types";
import type { WorkbookQueryFormatter, WorkbookRoomQueries } from "./query/types";
import type { WorkbookRoomFinalizationAction, WorkbookRoomFinalizationEvent, WorkbookRoomFinalizationPage,
  WorkbookRoomFinalizationQuery, WorkbookRoomFinalizationState } from "./finalization/types";

/** Exact position in the room log. Unchanged edits still receive a sequence. */
export interface WorkbookRoomCursor {
  /** Monotonic operation sequence, including successful no-op commands. */
  readonly sequence: number;
  /** Revision of authored workbook state. */
  readonly revision: number;
}

/** Durable position and owner fence of one room. */
export interface WorkbookRoomHead extends WorkbookRoomCursor {
  /** Acquired term. Older writers cannot append to a newer term. */
  readonly term: number;
}

/** Immutable workbook baseline and current durable head. */
export interface WorkbookRoomBaseline {
  /** Worksheet identities shared by every replica. */
  readonly workbook: WorkbookSnapshot;
  /** Last accepted transaction and active owner. */
  readonly head: WorkbookRoomHead;
}

/** Request facts captured together at the last confirmed revision. */
interface WorkbookRoomOperationBasis {
  /** Logical identity scoped to this authenticated actor. */
  readonly operationId: string;
  /** Workbook and operation revision used to plan or review this edit. */
  readonly basis: WorkbookRoomCursor;
}

/** One batch using the same command descriptors as the editor and AI. */
export interface WorkbookRoomEdit extends WorkbookRoomOperationBasis {
  /** A new edit, distinct from navigating the author's history. */
  readonly kind: "edit";
  /** Atomic ordered commands. */
  readonly commands: WorkbookEdit["commands"];
  /** Explicit approval for warning-level violations in this batch. */
  readonly acceptValidationWarnings?: boolean | undefined;
  /** Revalidate the ranges of disjoint direct literal inputs across intervening revisions. */
  readonly rebaseLiterals?: boolean | undefined;
}

/** Authorization to publish exactly the last reviewed staged checkpoint. */
export interface WorkbookRoomStagedCommit extends WorkbookRoomOperationBasis {
  /** Publishes a server-owned prepared transaction. */
  readonly kind: "staged-edit";
  /** Opaque checkpoint identity issued by the room. */
  readonly stageId: string;
  /** Whether advisory input warnings were accepted by the user. */
  readonly acceptValidationWarnings?: boolean | undefined;
}

/** One mode change of the authenticated author's fill at the current room head. */
export type WorkbookRoomFillMode = WorkbookRoomOperationBasis & WorkbookFillChoice & {
  /** Uses the exact native fill previously accepted by the room. */
  readonly kind: "fill-mode";
  /** Actor-scoped identity of the preceding fill or mode change. */
  readonly previousOperationId: string;
  /** Explicit approval of native warning-level validation. */
  readonly acceptValidationWarnings?: boolean | undefined;
};

/** Navigation of the authenticated author's conditional history. */
export interface WorkbookRoomHistoryMove extends WorkbookRoomOperationBasis {
  /** Direction from the author's current undo or redo cursor. */
  readonly kind: "undo" | "redo";
}

/** Whole-workbook version selected at a specific confirmed room head. */
export interface WorkbookRoomRestore extends WorkbookRoomOperationBasis {
  /** Explicit administrative recovery. */
  readonly kind: "restore";
  /** Immutable earlier sequence in this room, or zero for the baseline. */
  readonly sequence: number;
}

/** Explicit protection management at a verified room head. */
export interface WorkbookRoomProtect extends WorkbookRoomOperationBasis {
  /** Updates room policy without changing workbook inputs. */
  readonly kind: "protect";
  /** Requested management action. */
  readonly action: WorkbookRoomProtectionAction;
}

/** Issuing, confirming, or managing a reviewed workbook checkpoint. */
export interface WorkbookRoomFinalize extends WorkbookRoomOperationBasis {
  /** Review action recorded in this room's durable log. */
  readonly kind: "finalize";
  /** User's precise choice at the reviewed head. */
  readonly action: WorkbookRoomFinalizationAction;
}

/** Authored room operation. */
export type WorkbookRoomOperation = WorkbookRoomEdit | WorkbookRoomStagedCommit | WorkbookRoomFillMode | WorkbookRoomHistoryMove | WorkbookRoomRestore | WorkbookRoomProtect | WorkbookRoomFinalize;

/** Durable author history of a replacement. Replicas receive the ordinary forward patch. */
export interface WorkbookRoomFillHistory {
  /** Immediately preceding operation in this fill action. */
  readonly previous: number;
  /** Revision immediately before the original fill. */
  readonly baseRevision: number;
  /** Reversible difference from the original fill to the chosen outcome. */
  readonly draft: WorkbookJournalEntry["draft"];
}

/** Authenticated participant and current scope, resolved by the host. */
export interface WorkbookRoomMember {
  /** Stable account or host-issued collaboration seat. */
  readonly id: string;
  /** Visible name recorded with the user's commit. */
  readonly name: string;
  /** Whether the whole workbook is readable at this time. */
  readonly readable: boolean;
  /** Whether the member may submit new workbook revisions. */
  readonly writable: boolean;
  /** Allows removal of messages authored by other members. */
  readonly moderateComments?: boolean | undefined;
  /** Host has granted whole-workbook version recovery to this account. */
  readonly restoreVersions?: boolean | undefined;
  /** May mark, cancel and manage the marking policy for finalized versions. */
  readonly manageFinalizations?: boolean | undefined;
  /** May publish forms that append records under this member's delegated grant. */
  readonly manageCollections?: boolean | undefined;
  /** May publish controlled read-only worksheet queries. */
  readonly manageQueries?: boolean | undefined;
  /** May manage and edit protected regions, subject to the host's other write grants. */
  readonly manageProtectedRanges?: boolean | undefined;
  /** @param scopes - Canonical actual write scopes. @returns Whether all scopes may be written. */
  readonly authorizeWrite?: ((scopes: readonly WorkbookRange[]) => boolean) | undefined;
}

/** One confirmed transition delivered to participants with current whole-workbook read permission. */
export interface WorkbookRoomRevision {
  /** Monotonic identity in the room log. */
  readonly sequence: number;
  /** Account responsible for the transaction. */
  readonly actorId: string;
  /** Authenticated display name captured at publication. */
  readonly author: string;
  /** Exact authoritative publication, including the journal's own receipt. */
  readonly entry: WorkbookJournalEntry;
}

/** Storage facts that do not travel to workbook readers. */
export interface WorkbookRoomRecord extends WorkbookRoomRevision {
  /** Single undo action corresponding to the accepted fill replacement. */
  readonly fillHistory?: WorkbookRoomFillHistory | undefined;
  /** Time the authority accepted the record. Older persisted operations may omit it. */
  readonly acceptedAt?: number | undefined;
  /** Actor-scoped logical request identity, independent of the engine's globally unique operation ID. */
  readonly operationId: string;
  /** Canonical JSON of the authored operation for exact retries. */
  readonly request: string;
  /** Original edit sequence addressed by a conditional history move. */
  readonly original?: number | undefined;
  /** Durable policy effects published atomically with the corresponding workbook entry. */
  readonly protectionChanges?: readonly WorkbookRoomProtectionChange[] | undefined;
  /** Confirmed review status and audit identity, detached from workbook content. */
  readonly finalization?: WorkbookRoomFinalizationEvent | undefined;
}

/** Serialized native log storage. Appends are atomic with the expected revision, owner fence and idempotency record. */
export interface WorkbookRoomStore {
  /** @param id - Trusted namespace. @returns Baseline and current head, or null if the room does not exist. */
  read(id: string): WorkbookRoomBaseline | null;
  /** @param id - Trusted namespace. @returns The current durable head, or null if it is unavailable. */
  head(id: string): WorkbookRoomHead | null;
  /** @param id - Trusted namespace. @param after - Exclusive sequence. @param limit - Maximum returned entries.
   * @returns Ascending durable entries. */
  entries(id: string, after: number, limit: number): readonly WorkbookRoomRecord[];
  /** @param id - Trusted namespace. @param actor - Authenticated owner. @param operationId - Logical request.
   * @returns Original committed outcome for that exact identity, if any. */
  lookup(id: string, actor: string, operationId: string): WorkbookRoomRecord | null;
  /** @param id - Trusted namespace. @param expected - Current acquired predecessor. @param saved - Checked next transition.
   * @returns True only when the record and new head were durably committed together. */
  append(id: string, expected: WorkbookRoomHead, saved: WorkbookRoomRecord): boolean;
}

/** Trusted configuration when opening a server's authority over an existing room. */
export interface WorkbookRoomOptions extends RoomRuntimeOptions {
  /** Room storage identity. */
  readonly id: string;
  /** Durable term already acquired by this process. */
  readonly term: number;
  /** Storage contract for authoritative transitions. */
  readonly store: WorkbookRoomStore;
  /** Calculation and source layout ports shared by every coeditor. */
  readonly workbook?: Omit<WorkbookSessionOptions, "isEditable" | "authorizeWrite" | "commentActor"> | undefined;
  /** Host has enabled room-level finalization and confirmation. */
  readonly finalization?: true | undefined;
  /** Host has installed a submit-only collection service. */
  readonly collectionForms?: true | undefined;
  /** Workbook display formatter supplied when the host accepts query publications. */
  readonly worksheetQueries?: WorkbookQueryFormatter | undefined;
  /** @param actorId - Authenticated identity from the host's transport. @returns Its current grant for the room. */
  readonly member: (actorId: string) => WorkbookRoomMember | null;
}

/** Per-account undo and redo availability at the reported head. */
export interface WorkbookRoomHistory {
  /** Account has a prior edit to attempt to reverse. */
  readonly undo: boolean;
  /** Account has a prior undo to attempt to reapply. */
  readonly redo: boolean;
}

/** Authenticated room participant advertised by one live connection. */
export interface WorkbookRoomParticipant {
  /** Stable participant key within the active roster. */
  readonly id: string;
  /** Stable account or seat. */
  readonly actorId: string;
  /** Current host-verified display name. */
  readonly name: string;
  /** Current write role. */
  readonly writable: boolean;
  /** Ephemeral selection belonging to this participant's current coordinate layout. */
  readonly selection?: WorkbookPresenceSelection | undefined;
}

/** Latest active range sent without authored or calculated cell contents. */
export interface WorkbookSelectionRequest {
  /** Current range in the sender's logical worksheet. */
  readonly range: WorkbookRange;
  /** Applied workbook revision when the range was sampled. */
  readonly revision: number;
}

/** Room-authorized position and the pinned meaning of its coordinates. */
export interface WorkbookPresenceSelection {
  /** Logical inclusive worksheet rectangle. */
  readonly range: WorkbookRange;
  /** Most recent confirmed transaction that could change coordinate interpretation. */
  readonly coordinateRevision: number;
}

/** A join response or page of confirmed entries after a replica cursor. */
export interface WorkbookRoomSync {
  /** Stable identity of the workbook checkpoint, even on pages with no mutations. */
  readonly workbookId: string;
  /** Current durable head without internal owner term. */
  readonly head: WorkbookRoomCursor;
  /** Initial workbook when the replica has no baseline. */
  readonly baseline?: WorkbookSnapshot | undefined;
  /** Consecutive accepted operations after the cursor. */
  readonly revisions: readonly WorkbookRoomRevision[];
  /** Authenticated ability to request writes now. */
  readonly writable: boolean;
  /** The current writer's identity for local comment previews. The authority checks each write again. */
  readonly commentActor?: WorkbookCommentActor | undefined;
  /** Per-author history at the head. */
  readonly history: WorkbookRoomHistory;
  /** Latest confirmed room protection capability and rules, when supported by this host. */
  readonly protection?: WorkbookRoomProtection | undefined;
  /** Review status at the head, when enabled and this page reaches the head. */
  readonly finalization?: WorkbookRoomFinalizationState | undefined;
  /** Active peers in the same authorized room, when the transport exposes presence. */
  readonly participants?: readonly WorkbookRoomParticipant[] | undefined;
}

/** Committed result returned again when an exact request is retried. */
export interface WorkbookRoomOutcome {
  /** Accepted operation position. */
  readonly sequence: number;
  /** Exact native receipt. */
  readonly receipt: WorkbookReceipt;
}

/** Serialized, host-authenticated workbook authority. */
export interface WorkbookRoom {
  /** Document namespace used by the shared room registry. */
  readonly clock: { readonly documentId: string };
  /** Current bounded room admission state. */
  readonly state: RoomRuntimeState;
  /** @param actor - Trusted caller. @returns Current readable grant, or throws when withdrawn. */
  access(actor: string): WorkbookRoomMember;
  /** @param actor - Trusted reader. @param selection - Latest browser location or explicit clear.
   * @returns Current grant and validated location, with undefined for an obsolete or invalid update. */
  projectSelection(actor: string, selection: WorkbookSelectionRequest | null): {
    readonly member: WorkbookRoomMember;
    readonly selection: WorkbookPresenceSelection | null | undefined;
  };
  /** @param actor - Trusted reader. @param query - Current or continued activity scope. @returns A bounded page of confirmed changes. */
  activity(actor: string, query: WorkbookActivityQuery): WorkbookActivityPage;
  /** @param actor - Trusted reader. @param query - History or confirmations. @returns One authorized review page. */
  finalizations(actor: string, query: WorkbookRoomFinalizationQuery): WorkbookRoomFinalizationPage;
  /** @param actor - Authorized form owner. @param draft - Reviewed header and question options. @returns Validated private binding. */
  describeCollection(actor: string, draft: WorkbookCollectionDraft): WorkbookCollectionBinding;
  /** @param submission - One bounded, replayable answer vector. @param resolve - Host lookup of the current submit-only grant.
   * @returns Native receipt for the accepted or previously accepted record. This entry point is only available to the host. */
  collect(submission: WorkbookCollectionSubmission, resolve: () => WorkbookCollectionGrant | null): Promise<WorkbookRoomOutcome>;
  /** Optional host-only scoped query operations, independent of workbook member access. */
  readonly queries?: WorkbookRoomQueries | undefined;
  /** @param actor - Trusted caller. @param after - Confirmed cursor or null to request the immutable baseline.
   * @returns Current role and the next consecutive page of revisions. */
  sync(actor: string, after: WorkbookRoomCursor | null): WorkbookRoomSync;
  /** @param actor - Authenticated editor. @param request - Next stage or discard.
   * @returns Private ready state for an append, or null after discard. */
  stage(actor: string, request: WorkbookRoomDraftRequest): Promise<WorkbookRoomDraftResult | null>;
  /** @param actor - Trusted caller. @param operation - Submitted logical edit or inverse.
   * @returns The durable receipt for the newly accepted or previously accepted edit. */
  submit(actor: string, operation: WorkbookRoomOperation): Promise<WorkbookRoomOutcome>;
  /** @param actor - Authenticated author with current read access. @param operation - Exact request whose reply was lost.
   * @returns Its durable outcome or null, without performing the operation. Optional for older hosts. */
  lookupReceipt?(actor: string, operation: WorkbookRoomOperation): Promise<WorkbookRoomOutcome | null>;
  /** @param actor - Trusted read identity. @param listener - Receives newly accepted revisions while access is valid.
   * @returns Unsubscribe callback. */
  subscribe(actor: string, listener: (revision: WorkbookRoomRevision) => void): () => void;
  /** @returns Completion after admitted authoritative work drains. */
  drain(): Promise<void>;
  /** Stops new work and releases the calculation after already admitted edits finish. */
  destroy(): void;
}

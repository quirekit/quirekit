import type { WorkbookJournal, WorkbookJournalEntry } from "@quirekit/workbook";
import type { createWorkbookRoomDraftRegistry } from "../draft/registry";
import type { createWorkbookRoomFinalizations } from "../finalization/catalog";
import type { WorkbookRoomFinalizationEvent } from "../finalization/types";
import type { createWorkbookRoomHistory } from "../history";
import type { createWorkbookRoomProtection } from "../protection/catalog";
import type { WorkbookRoomProtectionChange } from "../protection/types";
import type { WorkbookRoomBaseline, WorkbookRoomEdit, WorkbookRoomMember, WorkbookRoomOperation, WorkbookRoomOutcome, WorkbookRoomRecord } from "../types";

/** Identity and publication state of one admitted room write. */
export interface WorkbookRoomWriteContext {
  /** Verified actor at admission. */
  actorId: string;
  /** Canonical request identity used to detect different retries. */
  request: string;
  /** Authored operation for live grant checks during persistence. */
  operation: WorkbookRoomOperation;
  /** Earlier sequence reversed by a history operation. */
  original?: number;
  /** Policy changes required to undo a structural edit. */
  undoProtection?: readonly WorkbookRoomProtectionChange[];
  /** Prior committed fill and its original content revision. */
  fillBasis?: { previous: number; baseRevision: number };
  /** Finalization event to reverse along with a restored workbook. */
  finalization?: WorkbookRoomFinalizationEvent;
  /** Live grant of the owner accepting a collection submission. */
  collection?: () => WorkbookRoomMember | null;
  /** Committed record, used to retire the owner if installation fails. */
  saved?: WorkbookRoomRecord;
}

/** Authority available to a submission while it owns the serialized room lane. */
export interface WorkbookRoomSubmissionState {
  /** Canonical workbook history and staged transaction support. */
  readonly journal: WorkbookJournal;
  /** Durable head, checked again after asynchronous restoration. */
  readonly head: () => WorkbookRoomBaseline["head"];
  /** Confirms the room still owns the durable head. */
  readonly assertOwner: () => void;
  /** Resolves a live reader or rejects the request. */
  readonly requireReader: (actor: string) => WorkbookRoomMember;
  /** Private editing checkpoints for the current workbook. */
  readonly drafts: ReturnType<typeof createWorkbookRoomDraftRegistry>;
  /** Finalization decisions and history. */
  readonly finalizations: ReturnType<typeof createWorkbookRoomFinalizations>;
  /** Per-author undo and redo indexes. */
  readonly history: ReturnType<typeof createWorkbookRoomHistory>;
  /** Current protection catalog. */
  readonly protections: ReturnType<typeof createWorkbookRoomProtection>;
  /** Enters and leaves the granted context consumed by the journal hooks. */
  readonly setActive: (context: WorkbookRoomWriteContext | undefined) => void;
  /** Applies an authorized batch of native edit commands. */
  readonly commitEdit: (operation: WorkbookRoomEdit, engineId: string) => Promise<void>;
  /** Appends the checked native entry and any policy changes at the durable head. */
  readonly persist: (entry: WorkbookJournalEntry, policy?: readonly WorkbookRoomProtectionChange[]) => void;
  /** Installs and broadcasts the already durable result. */
  readonly publishAccepted: (context: WorkbookRoomWriteContext) => WorkbookRoomOutcome;
}

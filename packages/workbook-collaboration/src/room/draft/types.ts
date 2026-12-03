import type { WorkbookEdit, WorkbookJournalDraftCheckpoint } from "@quirekit/workbook";
import type { WorkbookRoomCursor } from "../types";

/** Identity and exact shared clock of a private staged request. */
interface WorkbookRoomDraftBasis {
  /** Author-scoped logical edit identity. */
  readonly operationId: string;
  /** Both room sequence and content revision are fixed until approval. */
  readonly basis: WorkbookRoomCursor;
}

/** Next group of native commands on the existing draft. */
export interface WorkbookRoomDraftAppend extends WorkbookRoomDraftBasis {
  /** Advances the calculated draft. */
  readonly kind: "append";
  /** One-based group identity used for retry and ordering. */
  readonly step: number;
  /** Checked by the authoritative planner. */
  readonly commands: WorkbookEdit["commands"];
}

/** Releases a private draft at the captured room clock. */
export interface WorkbookRoomDraftDiscard extends WorkbookRoomDraftBasis {
  /** Cancels the uncommitted request. */
  readonly kind: "discard";
}

/** Authenticated private work, independent of confirmed room operations. */
export type WorkbookRoomDraftRequest = WorkbookRoomDraftAppend | WorkbookRoomDraftDiscard;

/** Calculated result of one staged group, returned only to its caller. */
export interface WorkbookRoomDraftResult {
  /** One-based accepted staged group. */
  readonly step: number;
  /** Starting authority clock echoed for the private replica. */
  readonly basis: WorkbookRoomCursor;
  /** Exact authored changes and preview for this group. */
  readonly checkpoint: WorkbookJournalDraftCheckpoint;
}

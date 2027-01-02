import type { WorkbookRange, WorkbookReceipt, WorkbookSession, WorkbookSessionOptions } from "@quirekit/workbook";
import type { WorkbookRoomDraftRequest, WorkbookRoomDraftResult } from "../room/draft/types";
import type { WorkbookRoomProtection, WorkbookRoomProtectionAction } from "../room/protection/types";
import type { WorkbookActivityPage, WorkbookActivityQuery } from "../room/activity/types";
import type { WorkbookRoomFinalizationAction, WorkbookRoomFinalizationPage, WorkbookRoomFinalizationQuery, WorkbookRoomFinalizationState } from "../room/finalization/types";
import type { WorkbookRoomCursor, WorkbookRoomHistory, WorkbookRoomOperation, WorkbookRoomOutcome, WorkbookRoomParticipant, WorkbookRoomSync, WorkbookSelectionRequest } from "../room/types";

/** Authenticated connection to one room. Wake notifications are hints and may be lost or repeated. */
export interface WorkbookRoomTransport {
  /** @param after - Confirmed cursor, or null to request the baseline. @returns One page of authorized changes. */
  sync(after: WorkbookRoomCursor | null): Promise<WorkbookRoomSync>;
  /** @param operation - Exact logical operation. @returns Its durable outcome, including previously accepted operations. */
  submit(operation: WorkbookRoomOperation): Promise<WorkbookRoomOutcome>;
  /** @returns Whether this connection negotiated authoritative staging. */
  supportsStages?(): boolean;
  /** @param request - Authenticated private draft work. @returns The draft checkpoint or discard acknowledgment. */
  stage?(request: WorkbookRoomDraftRequest): Promise<WorkbookRoomDraftResult | null>;
  /** @param wake - Requests a durable synchronization when remote work or role information changes.
   * @returns Unsubscribe callback. */
  subscribe(wake: () => void): () => void;
  /** @param selection - Latest transient selection, or null to clear it. */
  select?(selection: WorkbookSelectionRequest | null): void;
  /** @param listener - Ephemeral peers independent of the log, or undefined when not negotiated. @returns Unsubscribe. */
  subscribePresence?(listener: (peers: readonly WorkbookRoomParticipant[] | undefined) => void): () => void;
  /** @returns Whether the connected host implements the standalone activity query. */
  supportsActivity?(): boolean;
  /** @param query - Scope and paging boundary. @returns Current authorized page. */
  activity?(query: WorkbookActivityQuery): Promise<WorkbookActivityPage>;
  /** @param query - Authorized finalization history or confirmer page. @returns Current authorized facts. */
  finalizations?(query: WorkbookRoomFinalizationQuery): Promise<WorkbookRoomFinalizationPage>;
  /** Closes this client's connection. */
  close(): void;
}

/** Current convergence and authority of a workbook client. */
export interface WorkbookRoomClientState {
  /** Latest applied sequence and content revision. */
  readonly cursor: WorkbookRoomCursor;
  /** Layout revision for selection and locating historical record coordinates. */
  readonly coordinateRevision: number;
  /** Whether the active connection supports history browsing. */
  readonly activity: boolean;
  /** Whether local preparation may write through to the room. */
  readonly writable: boolean;
  /** Whether the replica caught up to a reachable authority. */
  readonly status: "ready" | "disconnected" | "closed";
  /** Current author's history availability from the authority. */
  readonly history: WorkbookRoomHistory;
  /** Confirmed range protection and management access on this connection. */
  readonly protection?: WorkbookRoomProtection | undefined;
  /** Confirmed review status, when this room provides it. */
  readonly finalization?: WorkbookRoomFinalizationState | undefined;
  /** Latest authorized roster of other connections. */
  readonly participants: readonly WorkbookRoomParticipant[];
}

/** Confirmed workbook replica, whose edits always pass through the room authority. */
export interface WorkbookRoomClient {
  /** Editor and AI entry point with normal workbook commands and revision events. */
  readonly workbook: WorkbookSession;
  /** @returns Last confirmed sequence, role and history. */
  state(): WorkbookRoomClientState;
  /** @param listener - Receives changed cursor, connection or permission facts. @returns Unsubscribe callback. */
  subscribe(listener: (state: WorkbookRoomClientState) => void): () => void;
  /** @returns Completion after reading and installing the durable head. */
  refresh(): Promise<void>;
  /** @param range - Transient selection at the currently applied revision, or null to clear. */
  select(range: WorkbookRange | null): void;
  /** @param listener - Current visible selection facts, emitted without changing durable workbench state. @returns Unsubscribe. */
  subscribeSelections(listener: (peers: readonly WorkbookRoomParticipant[]) => void): () => void;
  /** @param query - Authorized log query. @returns One bounded page, separate from revision replay. */
  activity(query: WorkbookActivityQuery): Promise<WorkbookActivityPage>;
  /** @param query - Authorized finalization history or confirmation page. @returns Durable review facts. */
  finalizations(query: WorkbookRoomFinalizationQuery): Promise<WorkbookRoomFinalizationPage>;
  /** @param operationId - Stable identity for retries. @param action - Explicit review decision.
   * @param basis - Reviewed cursor. @returns Receipt after the decision is installed. */
  finalize(operationId: string, action: WorkbookRoomFinalizationAction, basis: WorkbookRoomCursor): Promise<WorkbookReceipt>;
  /** @param operationId - Stable logical identity. @param sequence - Historical version.
   * @param basis - Head confirmed by the user. @returns Receipt after the replica applies the recovery. */
  restore(operationId: string, sequence: number, basis: WorkbookRoomCursor): Promise<WorkbookReceipt>;
  /** @param operationId - Stable logical identity. @param action - Explicit management change.
   * @param basis - Room head reviewed by the user. @returns Receipt after the updated policy reaches the replica. */
  protect(operationId: string, action: WorkbookRoomProtectionAction, basis: WorkbookRoomCursor): Promise<WorkbookReceipt>;
}

/** Options for opening an independently calculated replica. */
export interface WorkbookRoomClientOptions {
  /** Workbook calculation, commands and retained presentation matching the authoritative room. */
  readonly workbook?: Omit<WorkbookSessionOptions, "isEditable"> | undefined;
  /** Whether an opened room keeps retrying after its connection drops. Defaults to true; access withdrawal is never retried. */
  readonly reconnect?: boolean | undefined;
}

import type { RosterDelta } from "@quirekit/collab-service";
import type { WorkbookErrorCode, WorkbookValidationIssue } from "@quirekit/workbook";
import type { WorkbookRoomDraftRequest, WorkbookRoomDraftResult } from "../room/draft/types";
import type { WorkbookActivityPage, WorkbookActivityQuery } from "../room/activity/types";
import type { WorkbookRoomFinalizationPage, WorkbookRoomFinalizationQuery } from "../room/finalization/types";
import type { WorkbookRoomCursor, WorkbookRoomOperation, WorkbookRoomOutcome, WorkbookRoomParticipant, WorkbookRoomSync, WorkbookSelectionRequest } from "../room/types";

/** Request from a collaborator to the dedicated room socket. */
export type WorkbookSocketRequest =
  | { readonly kind: "hello"; readonly id: string; readonly room: string; readonly credential: string; readonly presence?: true | undefined }
  | { readonly kind: "sync"; readonly id: string; readonly after: WorkbookRoomCursor | null }
  | { readonly kind: "selection"; readonly value: WorkbookSelectionRequest | null }
  | { readonly kind: "activity"; readonly id: string; readonly query: WorkbookActivityQuery }
  | { readonly kind: "finalizations"; readonly id: string; readonly query: WorkbookRoomFinalizationQuery }
  | { readonly kind: "stage"; readonly id: string; readonly request: WorkbookRoomDraftRequest }
  | { readonly kind: "receipt"; readonly id: string; readonly operation: WorkbookRoomOperation }
  | { readonly kind: "submit"; readonly id: string; readonly operation: WorkbookRoomOperation };

/** Safe, bounded error from the authenticated workbook authority. */
export interface WorkbookSocketFailure {
  /** Standard workbook error understood by the editor or a transport failure code. */
  readonly code: WorkbookErrorCode | "unavailable";
  /** Actionable message suitable for the sending application. */
  readonly message: string;
  /** Optional validation feedback from the proposed values. */
  readonly validation?: { readonly count: number; readonly issues: readonly WorkbookValidationIssue[] } | undefined;
}

/** Response or lossy synchronization wake from the room. */
export type WorkbookSocketMessage =
  | { readonly kind: "ready"; readonly id: string; readonly peers?: readonly WorkbookRoomParticipant[] | undefined; readonly activity?: true | undefined;
      readonly stages?: true | undefined; readonly receipts?: true | undefined }
  | { readonly kind: "synced"; readonly id: string; readonly value: WorkbookRoomSync }
  | { readonly kind: "staged"; readonly id: string; readonly value: WorkbookRoomDraftResult | null }
  | { readonly kind: "accepted"; readonly id: string; readonly value: WorkbookRoomOutcome }
  | { readonly kind: "receipt-result"; readonly id: string; readonly value: WorkbookRoomOutcome | null }
  | { readonly kind: "activity-page"; readonly id: string; readonly value: WorkbookActivityPage }
  | { readonly kind: "finalization-page"; readonly id: string; readonly value: WorkbookRoomFinalizationPage }
  | { readonly kind: "presence"; readonly value: RosterDelta<WorkbookRoomParticipant> }
  | { readonly kind: "error"; readonly id: string; readonly error: WorkbookSocketFailure }
  | { readonly kind: "wake" };

/** Browser socket setup for one authorized room. */
export interface WorkbookSocketTransportOptions {
  /** Trusted ws or wss endpoint. Credentials travel in the handshake frame. */
  readonly url: string;
  /** Authorized room namespace. */
  readonly room: string;
  /** Host-issued room credential. */
  readonly credential: string;
  /** Bound in milliseconds for one request or initial connection. */
  readonly timeoutMs?: number | undefined;
}

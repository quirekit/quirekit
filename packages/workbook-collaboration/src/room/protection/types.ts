import type { WorkbookRange } from "@quirekit/workbook";

/** Identifies an area reserved for the room's protection managers. */
export interface WorkbookRoomProtectedRange {
  /** Identity allocated by the authority. */
  readonly id: string;
  /** Inclusive worksheet coordinates. Full bounds apply to the worksheet identity across axis edits. */
  readonly range: WorkbookRange;
}

/** Latest policy and the verified member's management grant. */
export interface WorkbookRoomProtection {
  /** Last durable sequence that changed protection or its bounds. */
  readonly sequence: number;
  /** Member can change protection and edit protected areas within the host's write policy. */
  readonly canManage: boolean;
  /** Host treats full bounds as worksheet-wide across structural edits. Older hosts omit this capability. */
  readonly supportsWholeWorksheet?: boolean;
  /** Regions reserved for managers, including ones retained for removed worksheet identities. */
  readonly ranges: readonly WorkbookRoomProtectedRange[];
}

/** Explicit change requested by a protection manager. */
export type WorkbookRoomProtectionAction = { readonly kind: "add"; readonly range: WorkbookRange }
  | { readonly kind: "remove"; readonly id: string };

/** Checked effect of a policy request or of a published coordinate change. */
export interface WorkbookRoomProtectionChange {
  /** The affected policy, which can be recovered together with deleted cells. */
  readonly id: string;
  /** Previous bounds, or null before creation. */
  readonly before: WorkbookRange | null;
  /** Resulting bounds, or null after removal or deletion of the last position. */
  readonly after: WorkbookRange | null;
}

/** Explicit participant decision about a saved workbook revision. */
export type WorkbookRoomFinalizationAction =
  | { readonly kind: "mark" }
  | { readonly kind: "confirm"; readonly sequence: number }
  | { readonly kind: "cancel"; readonly sequence: number }
  | { readonly kind: "restore"; readonly sequence: number }
  | { readonly kind: "settings"; readonly editorsCanMark: boolean };

/** Relationship of the latest reviewed checkpoint to the current authored content. */
export type WorkbookFinalizationPointer = { readonly status: "draft" }
  | { readonly status: "current" | "changed"; readonly sequence: number };

/** Auditable effect stored alongside the content journal, including reversals of restores. */
export type WorkbookRoomFinalizationEvent = Exclude<WorkbookRoomFinalizationAction, { kind: "restore" }>
  | { readonly kind: "restore"; readonly before: WorkbookFinalizationPointer; readonly after: WorkbookFinalizationPointer };

/** Public summary of one immutable checkpoint, without participant identifiers. */
export interface WorkbookRoomFinalizationMark {
  /** Log sequence containing the marker, usable to open this precise XLSX. */
  readonly sequence: number;
  /** Authored revision at the time of marking. */
  readonly revision: number;
  /** Verified display name of the issuer. */
  readonly author: string;
  /** Wall-clock time at which the authority accepted the mark. */
  readonly acceptedAt: number;
  /** Confirming identities, including the issuer, counted once each. */
  readonly confirmations: number;
}

/** Authenticated confirmation of a specific, immutable finalized version. */
export interface WorkbookRoomFinalizationConfirmation {
  /** Durable event sequence and stable rendering key. */
  readonly sequence: number;
  /** Display name recorded by the room authority. */
  readonly author: string;
  /** Publication time of this confirmation. */
  readonly acceptedAt: number;
  /** Whether this is the initial confirmation made by the issuer. */
  readonly issuer: boolean;
}

/** Latest room facts and the requesting seat's capabilities. */
export interface WorkbookRoomFinalizationState {
  /** No current mark, active mark, or content modified since marking. */
  readonly status: WorkbookFinalizationPointer["status"];
  /** Marker presently identifying the workbook as final. */
  readonly current?: WorkbookRoomFinalizationMark | undefined;
  /** Most recent relevant mark when later content superseded it. */
  readonly latest?: WorkbookRoomFinalizationMark | undefined;
  /** At least one version has been marked in this room. */
  readonly hasHistory: boolean;
  /** Current participant has already confirmed the active mark. */
  readonly confirmed: boolean;
  /** Current participant may create a new mark for the latest content. */
  readonly canMark: boolean;
  /** Current participant can change the marking policy. */
  readonly canManage: boolean;
  /** Current participant can cancel the active mark. */
  readonly canCancel: boolean;
  /** Current participant can restore a whole prior checkpoint. */
  readonly canRestore: boolean;
  /** Whether the owner has allowed editors to publish marks. */
  readonly editorsCanMark: boolean;
}

/** Independent, bounded browsing of history or one checkpoint's confirmations. */
export type WorkbookRoomFinalizationQuery =
  | { readonly kind: "history"; readonly before?: number }
  | { readonly kind: "confirmations"; readonly sequence: number; readonly offset?: number };

/** A page of finalized versions or confirming participants in stable order. */
export type WorkbookRoomFinalizationPage =
  | { readonly kind: "history"; readonly entries: readonly WorkbookRoomFinalizationMark[]; readonly next: number | null }
  | { readonly kind: "confirmations"; readonly entries: readonly WorkbookRoomFinalizationConfirmation[]; readonly next: number | null };

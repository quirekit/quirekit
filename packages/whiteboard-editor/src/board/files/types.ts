/** Portable host-approved identity. Never supply access tokens, paths to temporary files or download URLs. */
export interface WhiteboardFileReference {
  /** Stable identifier of the owning file service. */ readonly namespace: string;
  /** Opaque file identity within that namespace. */ readonly fileId: string;
  /** Stable sheet range, page, anchor or other host-defined fragment. */ readonly range?: string;
  /** Pinned version. Omit to follow the current original. */ readonly version?: string;
}

/** Only a deliberately supplied image becomes a self-contained copy. */
export type WhiteboardFilePick =
  | { readonly kind: "reference"; readonly reference: WhiteboardFileReference }
  | {
      /** Several cards placed as one undoable step. */ readonly kind: "references";
      /** Columns from left to right, each listed from top to bottom. */
      readonly columns: readonly (readonly WhiteboardFileReference[])[];
    }
  | { readonly kind: "snapshot"; readonly file: File };

/** Emphasis shared by card states and file relations. */
export type WhiteboardFileTone = "neutral" | "warning" | "danger";

/** Short state shown at the foot of a file card. */
export interface WhiteboardFileBadge {
  /** Localized text supplied by the host. */ readonly label: string;
  /** Defaults to neutral. */ readonly tone?: WhiteboardFileTone;
}

/** Host command offered while one file card is selected. */
export interface WhiteboardFileAction {
  /** Stable value passed back to the host. */ readonly value: string;
  /** Localized command name. */ readonly label: string;
  /** Icon registry name. */ readonly icon: string;
  /** Show the command without allowing it. */ readonly disabled?: boolean;
}

/** One file uses content from another. The host stores it; the board only displays it. */
export interface WhiteboardFileRelation {
  /** Stable identity. */ readonly id: string;
  /** File providing the content. */ readonly from: string;
  /** File using it. */ readonly to: string;
  /** Short text on the line. It opens the relation when the host supports that. */ readonly label?: string;
  /** Emphasis for a relation that needs attention. */ readonly tone?: WhiteboardFileTone;
}

/** An authorized, session-only projection of a file or fragment. */
export interface WhiteboardFilePreview {
  /** Only a ready result can authorize more actions. */ readonly status: "ready";
  /** Human-readable title, never written to the board. */ readonly title: string;
  /** Optional plain-text excerpt approved for this view. */ readonly summary?: string;
  /** Version checked by the host before opening or editing. */ readonly revision: string;
  /** First-page image, kept in memory only. PNG, JPEG, WebP or GIF up to 8 MB. */ readonly thumbnail?: Blob;
  /** Current state of the original, such as pending updates. */ readonly badge?: WhiteboardFileBadge;
  /** Allow a user-initiated open at the reference. */ readonly canOpen?: boolean;
  /** Allow a user-initiated edit against this revision. */ readonly canEdit?: boolean;
}

/** File lookup does not confer write permission. */
export type WhiteboardFileResolution = WhiteboardFilePreview | { readonly status: "missing" | "denied" | "unavailable" };
/** Host-owned operation. Editing and saving the original are outside whiteboard history. */
export type WhiteboardFileResult = "opened" | "saved" | "cancelled" | "denied" | "missing" | "conflict";

/** Optional host capabilities. Replace this object on an authorization change to clear live previews. */
export interface WhiteboardFileSource {
  /** Only matching references can be resolved. Not needed for a snapshot-only picker. */ readonly namespace?: string;
  /** Read cards as they come into view. Off by default, so nothing is requested before a user action. */
  readonly resolveVisible?: boolean;
  /** @param signal - Cancelled when the originating view changes. @returns Approved content or null on cancellation. */
  pick?(signal: AbortSignal): Promise<WhiteboardFilePick | null>;
  /** @param reference - Validated portable locator. @param signal - Request lifetime. @returns An authorized preview or a failure state. */
  resolve?(reference: WhiteboardFileReference, signal: AbortSignal): Promise<WhiteboardFileResolution>;
  /** @param reference - Exact location. @param revision - Displayed version. @param signal - Request lifetime. @returns Host result after viewing. */
  open?(reference: WhiteboardFileReference, revision: string, signal: AbortSignal): Promise<WhiteboardFileResult>;
  /** @param reference - Current original. @param revision - Expected version for host confirmation and saving. @param signal - Request lifetime. @returns Host decision. */
  edit?(reference: WhiteboardFileReference, revision: string, signal: AbortSignal): Promise<WhiteboardFileResult>;
  /** @param reference - Selected file. @returns Commands listed after "View file" while editing is allowed. */
  actions?(reference: WhiteboardFileReference): readonly WhiteboardFileAction[];
  /** @param value - Chosen command. @param reference - Selected file. @param signal - Request lifetime. @returns Completion of the host task. */
  act?(value: string, reference: WhiteboardFileReference, signal: AbortSignal): Promise<void>;
  /**
   * Called after the user deletes cards. Files and relations are unaffected.
   * @param references - Files of the deleted cards. @param undo - Puts them back while nothing else has changed. Returns whether it did.
   */
  removed?(references: readonly WhiteboardFileReference[], undo: () => boolean): void;
  /** @param relation - Activated line. @param anchor - Its label, for positioning a host popover. */
  openRelation?(relation: WhiteboardFileRelation, anchor: HTMLElement): void;
  /** @param from - Source file. @param to - Possible user of its content. @returns A reason to refuse, or nothing to allow it. */
  canConnect?(from: WhiteboardFileReference, to: WhiteboardFileReference): string | undefined;
  /** @param from - Source file. @param to - Target card, or undefined when the user asks to choose one. @param signal - Request lifetime. @returns Completion of the host task. */
  connect?(from: WhiteboardFileReference, to: WhiteboardFileReference | undefined, signal: AbortSignal): Promise<void>;
}

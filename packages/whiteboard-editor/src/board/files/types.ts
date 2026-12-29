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
  | { readonly kind: "snapshot"; readonly file: File };

/** An authorized, session-only projection of a file or fragment. */
export interface WhiteboardFilePreview {
  /** Only a ready result can authorize more actions. */ readonly status: "ready";
  /** Human-readable title, never written to the board. */ readonly title: string;
  /** Optional plain-text excerpt approved for this view. */ readonly summary?: string;
  /** Version checked by the host before opening or editing. */ readonly revision: string;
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
  /** @param signal - Cancelled when the originating view changes. @returns Approved content or null on cancellation. */
  pick?(signal: AbortSignal): Promise<WhiteboardFilePick | null>;
  /** @param reference - Validated portable locator. @param signal - Request lifetime. @returns An authorized preview or a failure state. */
  resolve?(reference: WhiteboardFileReference, signal: AbortSignal): Promise<WhiteboardFileResolution>;
  /** @param reference - Exact location. @param revision - Displayed version. @param signal - Request lifetime. @returns Host result after viewing. */
  open?(reference: WhiteboardFileReference, revision: string, signal: AbortSignal): Promise<WhiteboardFileResult>;
  /** @param reference - Current original. @param revision - Expected version for host confirmation and saving. @param signal - Request lifetime. @returns Host decision. */
  edit?(reference: WhiteboardFileReference, revision: string, signal: AbortSignal): Promise<WhiteboardFileResult>;
}

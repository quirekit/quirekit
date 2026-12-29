/// <reference path="./styles.d.ts" />
import type { QuireKitTheme } from "@quirekit/ui";
import type { WhiteboardSnapshot } from "./board/types";
import type { WhiteboardDocument, WhiteboardEditRequest } from "@quirekit/whiteboard";
import type { WhiteboardDraftOptions } from "./draft/types";
/** Upload task for one preview image. */
export interface WhiteboardPreviewUploadContext {
  /** Aborted when the dialog closes. */ readonly signal: AbortSignal;
  /** Board title, usable as a file name. */ readonly name: string;
}
/** Host storage for preview PNGs. @returns Persistent `http(s)` or site-relative address. */
export type WhiteboardPreviewUpload = (image: Blob, context: WhiteboardPreviewUploadContext) => Promise<string>;
/** One host-owned modal editing task. */
export interface WhiteboardDialogOptions {
  /** Mount-time tool and command set. */ readonly extensions?: readonly import("@quirekit/whiteboard-core").AnyExtension[] | undefined;
  /** Optional host file access. Omission keeps all file references inert. */ readonly fileSource?: import("./board/files/types").WhiteboardFileSource | null | undefined;
  /** Optional exact HTTPS origins for interactive web cards. An empty list keeps every card static. */
  readonly embedOrigins?: readonly string[] | undefined;
  /** Mapped host target and atomic commit. */ readonly request: WhiteboardEditRequest;
  /** Stable host identity enabling optional local recovery. */ readonly drafts?: WhiteboardDraftOptions | undefined;
  /** Mounted document, supporting independent windows. */ readonly ownerDocument: Document;
  /** Interface language for this independently mounted task; defaults to Chinese. */ readonly locale?: string;
  /** Host theme captured at task opening. */ readonly theme?: QuireKitTheme;
  /** Optional host lifetime. */ readonly signal?: AbortSignal;
  /** Lightweight title task that does not mount the drawing runtime. */ readonly mode?: "edit" | "rename";
  /** Stores the preview PNG and saves its address; omitted keeps the preview inline as base64. */ readonly uploadPreview?: WhiteboardPreviewUpload | undefined;
}
/** Disposable modal lifetime; the request is released exactly once. */
export interface WhiteboardDialogHandle {
  /** Cancels without committing document content. */ close(): void;
}

/** A board authoring session shared by the native dialog adapters. */
export interface WhiteboardPreviewSession {
  /** @returns One frozen scene with its matching PNG. */ snapshot(): Promise<WhiteboardSnapshot>;
  /** @param accepted - New baseline when continuing to edit after saving. @returns Whether the checkpoint was removed after host acceptance. */ clearDraft(accepted?: WhiteboardDocument): Promise<boolean>;
}

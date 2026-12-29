import type { QuireDocumentSdk } from "../document-sdk/types";
import type { DocumentRequestState } from "../document-sdk/requests/types";

/** One text-bearing unit in canonical reading order. */
export interface QuireAiTextBlock {
  /** Stable opaque owner identity; never sent to the model. */
  readonly key: string;
  /** Exact selectable text, in UTF-16 coordinates. */
  readonly text: string;
  /** One-based physical page, if the editor paginates. */
  readonly page?: number | undefined;
  /** Native structural role when known. */
  readonly role?: string | undefined;
  /** Whether this block can ever be edited through the plain-text operation. */
  readonly writable: boolean;
  /** The host has verified this is the only blank body paragraph, including non-text content checks. */
  readonly draftable?: boolean;
}

/** One ordered paragraph in an explicitly requested draft. */
export interface QuireAiDraftParagraph {
  /** Semantic intent, mapped to native paragraph styles by the host. */
  readonly role: "title" | "recipient" | "body" | "issuer" | "date";
  /** Plain text of this paragraph, without paragraph separators. */
  readonly text: string;
}

/** One atomic insertion into a verified blank document. */
export interface QuireAiBlockDraft {
  /** Identity of the single blank paragraph observed by the model. */
  readonly key: string;
  /** Revision against which the user reviewed the draft. */
  readonly revision: string;
  /** Exact paragraphs in preview order. */
  readonly paragraphs: readonly QuireAiDraftParagraph[];
}

/** A directed edge in one native block. */
export interface QuireAiBlockPosition {
  /** Stable native block key. */
  readonly key: string;
  /** UTF-16 offset into the block. */
  readonly offset: number;
}

/** Request's native text selection. */
export interface QuireAiBlockSelection {
  /** Fixed edge. */
  readonly anchor: QuireAiBlockPosition;
  /** Moving edge. */
  readonly head: QuireAiBlockPosition;
}

/** One exact text replacement supported by a block document. */
export interface QuireAiBlockReplacement {
  /** Owner identity from the read or captured selection. */
  readonly key: string;
  /** Inclusive start in the block. */
  readonly from: number;
  /** Exclusive end in the block. */
  readonly to: number;
  /** New text in a single block. */
  readonly text: string;
  /** Canonical revision that must still own the target at commit. */
  readonly revision: string;
}

/** Editor-supplied facts and one native command, independent of the model or provider. */
export interface QuireAiBlockDocument {
  /** Serializes writers even if multiple SDKs are attached to the same editor. */
  readonly identity: object;
  /** @returns Whether this binding still owns an open editor. */
  isOpen(): boolean;
  /** @returns Whether the editor supports and currently allows text writes. */
  isEditable(): boolean;
  /** @returns A revision that changes only when canonical content changes. */
  revision(): string;
  /** @returns Exact text blocks at the current canonical revision. */
  blocks(): readonly QuireAiTextBlock[];
  /** @param page - Zero-based physical page. @param signal - Lifetime of this read.
   * @returns A PNG from this revision, without the selection or editor controls.
   */
  readonly picturePage?: ((page: number, signal: AbortSignal) => Promise<Uint8Array>) | undefined;
  /** @returns A captured selection, after any pending native input is confirmed. */
  captureSelection(): QuireAiBlockSelection | null;
  /** @param edit - Exact validated request. @returns Whether the native transaction committed. */
  replace(edit: QuireAiBlockReplacement): boolean;
  /** @param draft - Validated draft to insert after rechecking the blank body.
   * @returns Whether the complete draft committed in one native transaction. */
  readonly insertDraft?: (draft: QuireAiBlockDraft) => boolean;
}

/** Host policy for a single document binding. */
export interface QuireAiBlockSdkOptions {
  /** Stable identity of this open document session. */
  readonly documentId: string;
  /** @param toolName - Requested document tool. @returns Whether the host allows document access. */
  readonly authorizeRead?: ((toolName: string) => boolean) | undefined;
  /** @param requestId - Model turn. @returns Policy for this exact request. Defaults to approval. */
  readonly authorizeWrite?: ((requestId: string | undefined) => "approve" | "direct" | "deny") | undefined;
}

/** Block document SDK with AI Runtime-owned system instructions. */
export interface QuireAiBlockSdk extends QuireDocumentSdk {
  /** Model-facing instructions common to block document adapters. */
  readonly instructions: string;
  /** @param requestId - Captured turn. @returns Its model-facing selection context, if available. */
  describeRequest(requestId: string): string | undefined;
}

/** Location of a text unit in one bounded reading projection. */
export interface QuireAiIndexedBlock extends QuireAiTextBlock {
  /** Model-visible stable label. */
  readonly id: string;
  /** Position in reading order. */
  readonly index: number;
  /** Start in the virtual reading coordinate space. */
  readonly start: number;
}

/** One retained projection, invalidated by a canonical content change. */
export interface QuireAiBlockSnapshot {
  /** Source content revision. */
  readonly revision: string;
  /** Text units in canonical order. */
  readonly blocks: readonly QuireAiIndexedBlock[];
  /** Fast selection lookup by native identity. */
  readonly byKey: ReadonlyMap<string, QuireAiIndexedBlock>;
  /** Fast tool lookup by AI identity. */
  readonly byId: ReadonlyMap<string, QuireAiIndexedBlock>;
  /** Block identities read by the current assistant at this exact revision. */
  readonly observed: Set<string>;
}

/** Request with its original selection retained independently of later turns. */
export interface QuireAiBlockRequest extends DocumentRequestState {
  /** Snapshot retained only when the request has a captured selection. */
  readonly captured: QuireAiBlockSnapshot | undefined;
  /** Strongly identified replacement when the user selected text in one text unit. */
  readonly selected: Omit<QuireAiBlockReplacement, "text"> | undefined;
  /** Bounded attached context for the model. */
  readonly description: string | undefined;
}

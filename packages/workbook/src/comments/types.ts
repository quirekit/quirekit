import type { WorkbookAddress, WorkbookRange } from "../model/types";

/** Document attribution captured from the trusted editing principal. */
export interface WorkbookCommentAuthor {
  /** Stable author identity in this document session. */
  readonly id: string;
  /** Display name at the time of the message. */
  readonly name: string;
}

/** Host-owned identity for a comment operation. */
export interface WorkbookCommentActor extends WorkbookCommentAuthor {
  /** Allows removing threads or replies authored by another participant. */
  readonly moderate?: boolean | undefined;
}

/** One plain-text entry in a cell discussion. */
export interface WorkbookCommentMessage {
  /** Durable message identifier. */
  readonly id: string;
  /** Author captured by the workbook authority. */
  readonly author: WorkbookCommentAuthor;
  /** Message text with normalized line breaks. */
  readonly text: string;
  /** Timestamp of the first publication, in epoch milliseconds when known. */
  readonly createdAt?: number | undefined;
}

/** A native threaded discussion or a plain legacy worksheet note. */
export interface WorkbookCommentThread {
  /** Identifier of the root message. */
  readonly id: string;
  /** Worksheet cell carrying the marker and native XLSX discussion. */
  readonly cell: WorkbookAddress;
  /** Full worksheet region when the discussion covers more than one cell. */
  readonly range?: WorkbookRange | undefined;
  /** Persisted representation. A note contains one message. */
  readonly kind: "thread" | "note";
  /** Whether the discussion is complete. */
  readonly resolved: boolean;
  /** Root followed by replies in document order. */
  readonly messages: readonly [WorkbookCommentMessage, ...WorkbookCommentMessage[]];
}

/** Exact reversible publication for one discussion identity. */
export interface WorkbookCommentChange {
  /** Root message identity. */
  readonly id: string;
  /** Previous canonical state, or null on insertion. */
  readonly before: WorkbookCommentThread | null;
  /** Next canonical state, or null on removal. */
  readonly after: WorkbookCommentThread | null;
}

/** Principal needed again when committing a prepared comment mutation. */
export interface WorkbookCommentWriteBasis {
  /** The authorized author of the operation. */
  readonly actorId: string;
  /** Whether preparing the request required moderation. */
  readonly moderate: boolean;
}

/** Intent against a workbook discussion or a new selected region. */
export type WorkbookCommentAction =
  | { readonly kind: "add"; readonly text: string }
  | { readonly kind: "reply"; readonly threadId: string; readonly text: string }
  | { readonly kind: "edit"; readonly threadId: string; readonly messageId: string; readonly text: string }
  | { readonly kind: "remove"; readonly threadId: string; readonly messageId: string }
  | { readonly kind: "resolve"; readonly threadId: string; readonly resolved: boolean };

import type { Node } from "@quirekit/pm-model";
import type { EditorState, Transaction } from "@quirekit/pm-state";
import type { ActivityHint } from "../records/types";
import type { RootStrategy } from "../tokens/root";

/** Editor access needed by the client. */
export interface EditorHost {
  /**
   * Returns the current editor state.
   *
   * @returns State.
   */
  getState(): EditorState;
  /**
   * Applies a transaction through the editor, including its plugins. The
   * transaction carries an accepted result, so plugins that refuse
   * transactions by who makes them, such as locks and document protection,
   * must admit it; the host marks it as collaboration for that.
   *
   * @param transaction - Transaction.
   */
  dispatch(transaction: Transaction): void;
  /**
   * Returns the current time in milliseconds; consecutive typing within a
   * second merges into one change. Defaults to `Date.now`.
   *
   * @returns Time.
   */
  now?(): number;
  /**
   * Stops the client when local plugins change collaboration results in a
   * way the server does not (proposal 4.2). On by default; a host whose
   * normalizing plugins are not all declared to the server may turn it off.
   * Follow-ups are counted either way.
   */
  readonly strictFollowUps?: boolean | undefined;
  /**
   * Tells whether the editor would accept a transaction, without applying
   * it, marked as `dispatch` would mark it. With it, a refused remote result
   * withdraws only the unsent change that caused the refusal.
   *
   * @param transaction - Transaction.
   * @returns Whether the editor's plugins admit it.
   */
  admits?(transaction: Transaction): boolean;
  /**
   * Tells whether a captured transaction undid or redid earlier work.
   *
   * @param transaction - Captured transaction.
   * @returns Whether it came from the undo history.
   */
  isUndo?(transaction: Transaction): boolean;
  /**
   * Actor id the server authenticated this member as. Changes the room made on the member's behalf (`LinearRoom.edit`),
   * such as an assistant's, then each become a step of the member's undo history; without it they arrive like anyone
   * else's.
   */
  readonly actor?: string | undefined;
  /**
   * Describes a captured transaction for the collaboration record (11.2):
   * its operation id, input class or a command's proposed kind.
   *
   * @param transaction - Captured transaction.
   * @returns Hint, or undefined.
   */
  activity?(transaction: Transaction): ActivityHint | undefined;
  /** Forgets the editor's undo history, after a reset, a withdrawal or a correction (ADR 0009). */
  clearHistory?(): void;
  /** Whether the member may only read: it applies remote changes and never captures or submits. */
  readonly readOnly?: boolean | undefined;
  /**
   * Keeps the local document from before the client dropped unconfirmed
   * work, as a recovery branch the user can open or export (proposal 7).
   * Called for every rejection, local withdrawal and reset that drops work.
   *
   * @param branch - What was dropped and why.
   */
  recover?(branch: RecoveryBranch): void;
  /**
   * Reports a change withdrawn locally because the server would refuse it
   * after remote changes the client caught up with. Server rejections arrive
   * through the session instead.
   *
   * @param reason - Rejection reason.
   */
  withdrew?(reason: string): void;
  /** Strategy of document attributes nothing declares; must match the authority's, default `checked`. */
  readonly undeclaredRoots?: RootStrategy | undefined;
  /**
   * Receives how long one phase of the client's work took, for measurement
   * (proposal 9.5): capturing a change, integrating entries, checking the
   * expected document, building a projection, and the editor's dispatch.
   *
   * @param phase - Phase.
   * @param ms - Milliseconds.
   */
  measure?(phase: ClientPhase, ms: number): void;
}

/** A measured phase of the client's work. */
export type ClientPhase = "capture" | "integrate" | "settle" | "project" | "dispatch";

/** Local work the client dropped, kept for recovery. */
export interface RecoveryBranch {
  /**
   * Why: the server rejected a change, the client withdrew changes that no
   * longer fit, it reset, write permission was revoked, the client reached
   * its offline limits (R8), or a drain ended before the work was sent (R19).
   */
  readonly cause: "rejected" | "withdrawn" | "reset" | "forbidden" | "limit" | "drain";
  /** The local document before the work was dropped. */
  readonly doc: Node;
  /** Unconfirmed changes dropped. */
  readonly changes: number;
  /** The server's reason, for a rejection. */
  readonly reason?: string | undefined;
}

/** Authority document and version used to reset a client. */
export interface AuthoritySnapshot {
  /** Authoritative document. */
  readonly doc: Node;
  /** Version of that document. */
  readonly version: number;
}

/** A position in the authority's document at one version, for presence. */
export interface SharedPosition {
  /** Authority version the position refers to. */
  readonly version: number;
  /** Position in that version's document. */
  readonly pos: number;
}

/** Unconfirmed work a reset to the authority's document dropped. */
export interface DiscardedWork {
  /** The local document before the reset, holding that work. */
  readonly doc: Node;
  /** Number of unconfirmed changes dropped. */
  readonly changes: number;
}

/**
 * Why a client stopped following the room: the editor refused the
 * authority's document, or local plugins keep changing collaboration
 * results, which means their sync rules differ from the server's.
 */
export type ClientFailure = "editor-refused-reset" | "incompatible-plugins";

/** Client counters. */
export interface ClientStats {
  /** Remote changes applied. */
  readonly remote: number;
  /** Remote changes that needed a whole-content replacement. */
  readonly inexact: number;
  /** Own submissions rejected. */
  readonly rejected: number;
  /** Changes dropped on their own (rejected, or no longer valid locally), keeping later work. */
  readonly withdrawn: number;
  /** Resets to the authority document. */
  readonly resets: number;
  /** Binding transactions the editor refused; the client then drops its own unconfirmed work that caused it. */
  readonly refused: number;
  /** Remote integrations whose projection drifted from the authority's result and was corrected. */
  readonly corrected: number;
  /** Own confirmed changes that did not equal the local change, each followed by a reset. */
  readonly mismatched: number;
  /** Changes local plugins appended to the binding's own transactions. */
  readonly followUps: number;
  /** Unconfirmed changes. */
  readonly pending: number;
  /** Confirmed version. */
  readonly version: number;
}

/** Most one submission carries (R9). */
export interface SubmissionBudget {
  /** Changes; default 64. */
  readonly changes?: number | undefined;
  /** UTF-8 bytes of the encoded changes; default 1 MB. */
  readonly bytes?: number | undefined;
}

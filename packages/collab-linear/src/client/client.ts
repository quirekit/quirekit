import type { Node } from "@quirekit/pm-model";
import type { Transaction } from "@quirekit/pm-state";
import { STALE_OBJECT } from "../authority/checked";
import type { LogEntry, SubmitResult, Submission } from "../authority/types";
import { checkedRootConflict } from "../tokens/root";
import type { Delta } from "../types";
import { captureChange } from "./capture";
import type { ClientCore } from "./core";
import { encodedBytes } from "./pending/budget";
import { PendingQueue } from "./pending/queue";
import { AcceptedHistory } from "./positions/history";
import { buildSubmission, receiveEntries, withdrawUnsent } from "./receive";
import { adopt } from "./recovery/recover";
import type { AuthoritySnapshot, ClientFailure, ClientStats, DiscardedWork, EditorHost, SharedPosition, SubmissionBudget } from "./types";
import { ConfirmedDocument } from "./recovery/withdraw";

/**
 * Client side of the protocol. Local changes are captured as the difference
 * between the last shared document and the editor's document, whatever
 * steps produced them. Remote changes are rebased over unconfirmed local
 * ones and dispatched as ordinary local steps outside the undo history.
 */
export class LinearClient {
  private readonly core: ClientCore;

  /**
   * Creates a client on a document equal to the authority's document at `version`.
   *
   * @param host - Editor access.
   * @param id - Client id, unique in the room; after a reset the client uses `<id>~<n>`.
   * @param version - Authority version of the editor's current document.
   */
  constructor(host: EditorHost, id: string, version = 0) {
    const doc = host.getState().doc;
    this.core = {
      host, rootId: id, id, version, shadow: doc, applying: false, stopped: false, failure: null, repeatedFollowUp: null, resetting: false, unsettled: false, capturedUnsettled: false, lastSettled: Number.NEGATIVE_INFINITY, lastDiscarded: null,
      pending: new PendingQueue((change, remote) => staleRootWrite(host, change, remote)), confirmed: new ConfirmedDocument(doc), history: new AcceptedHistory(version),
      counters: { remote: 0, inexact: 0, rejected: 0, withdrawn: 0, resets: 0, refused: 0, corrected: 0, mismatched: 0, followUps: 0 }
    };
  }

  /**
   * The local document as it was before the last reset that dropped
   * unconfirmed work, so a host can offer to recover it.
   *
   * @returns Discarded work, or null when no reset dropped any.
   */
  get discarded(): DiscardedWork | null {
    return this.core.lastDiscarded;
  }

  /**
   * Whether the editor refused the authority's document during a reset, so
   * the client can no longer follow the room and the host must reload.
   *
   * @returns True once stopped.
   */
  get failed(): boolean {
    return this.core.stopped;
  }

  /**
   * Why the client stopped following the room.
   *
   * @returns Failure, or null while it follows the room.
   */
  get failure(): ClientFailure | null {
    return this.core.failure;
  }

  /**
   * Current client id, which changes after every reset.
   *
   * @returns Id.
   */
  get id(): string {
    return this.core.id;
  }

  /**
   * Whether a reset waits for the authority's document. The host makes the
   * editor read-only, fetches the document and passes it to `adopt`.
   *
   * @returns True while resetting.
   */
  get resetting(): boolean {
    return this.core.resetting;
  }

  /** Counters for tests and measurement. */
  get stats(): ClientStats {
    return { ...this.core.counters, pending: this.core.pending.length, version: this.core.version };
  }

  /**
   * Records editor changes made since the last capture as one change.
   *
   * @param transaction - The transaction that produced the change, when known; its step maps place ambiguous edits.
   */
  capture(transaction?: Transaction): void {
    captureChange(this.core, transaction);
  }

  /**
   * Builds the submission of the oldest unconfirmed changes.
   *
   * @param budget - Most changes and encoded bytes one submission carries (R9); at least one change is always sent.
   * @returns Submission, or null when nothing is pending.
   */
  submission(budget?: SubmissionBudget): Submission | null {
    return buildSubmission(this.core, budget);
  }

  /** @returns The editor's current document. */
  get doc(): Node { return this.core.host.getState().doc; }

  /** @returns Encoded UTF-8 size of the unconfirmed changes, for the client limits (R8). */
  pendingBytes(): number { return encodedBytes(this.core.pending.list); }

  /**
   * The newest unconfirmed change when it has not been sent, with its size.
   *
   * @returns Seq and encoded bytes, or undefined.
   */
  newestUnsent(): { readonly seq: number; readonly bytes: number } | undefined {
    const tail = this.core.pending.unsentTail();
    return tail === undefined ? undefined : { seq: tail.change.seq, bytes: encodedBytes([tail.change]) };
  }

  /**
   * Undoes one unsent change locally and keeps the later ones, as a rejection
   * would; the document before it goes to the host's recovery branch.
   *
   * @param seq - Unsent change.
   * @param reason - Reason reported with the recovery branch.
   * @returns Whether the change was withdrawn; false when it was sent or the client had to reset.
   */
  withdraw(seq: number, reason: string): boolean {
    return withdrawUnsent(this.core, seq, reason);
  }

  /**
   * Sequence number of the oldest unconfirmed change.
   *
   * @returns Seq, or undefined when nothing is pending.
   */
  get oldestPending(): number | undefined {
    return this.core.pending.head()?.seq;
  }

  /**
   * Integrates accepted entries and the outcome of this client's submission.
   * A rejected change, or a pending change that no longer fits after remote
   * changes, is dropped on its own and the changes after it stay pending;
   * only when that fails does the editor reset to the authority's document.
   *
   * @param entries - Entries after this client's version, in order.
   * @param result - Outcome of the last submission, if any.
   * @param snapshot - Authority state used for a reset, or null when the host has to fetch it; the client then waits in the resetting state.
   */
  receive(entries: readonly LogEntry[], result: SubmitResult | undefined, snapshot: () => AuthoritySnapshot | null): void {
    receiveEntries(this.core, entries, result, snapshot);
  }

  /**
   * Replaces local state with the authority's document, dropping unconfirmed changes.
   *
   * @param snapshot - Authority document and version.
   */
  adopt(snapshot: AuthoritySnapshot): void {
    adopt(this.core, snapshot);
  }

  /**
   * Expresses a position of the editor's document for other members.
   *
   * @param pos - Local position.
   * @returns Position against the confirmed version.
   */
  sharePosition(pos: number): SharedPosition {
    this.capture();
    return this.core.history.share(pos, this.core.version, this.core.pending.list);
  }

  /**
   * Carries another member's position to the editor's document.
   *
   * @param position - Published position.
   * @param assoc - Side of an insertion at the position to stay on.
   * @returns Local position, or null until this client reaches that version.
   */
  resolvePosition(position: SharedPosition, assoc = 1): number | null {
    this.capture();
    const mapped = this.core.history.resolve(position, this.core.version, this.core.pending.list, assoc);
    return mapped === null ? null : Math.max(0, Math.min(mapped, this.core.host.getState().doc.content.size));
  }
}

/**
 * Finds a checked document attribute an unsent change writes that a remote
 * change wrote as well: once the change is rebased over it and submitted, the
 * server no longer sees the two as concurrent (proposal 5.6).
 *
 * @param host - Editor access.
 * @param change - Unsent change.
 * @param remote - Remote change it is being rebased over.
 * @returns Rejection reason, or null.
 */
function staleRootWrite(host: EditorHost, change: Delta, remote: Delta): string | null {
  const attribute = checkedRootConflict(host.getState().schema, change, [remote], host.undeclaredRoots ?? "checked");
  return attribute === null ? null : `${STALE_OBJECT}:${attribute}`;
}

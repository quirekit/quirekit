import { UNDO_CONFLICT } from "../../authority/authority";
import type { Change, SubmitResult } from "../../authority/types";
import { transform } from "../../delta/transform";
import type { ActivityHint } from "../../records/types";
import type { Delta } from "../../types";

/**
 * A client's unconfirmed changes in authoring order, and which of them the
 * authority may already have accepted. A change that was sent and not
 * reported rejected or unprocessed is only ever decided by the authority:
 * the client never withdraws it on its own.
 */
export class PendingQueue {
  private changes: Change[] = [];
  private nextSeq = 0;
  // Highest sequence number the authority may have accepted.
  private sent = -1;
  // Value of `sent` before the last submission, restored when the authority processed nothing.
  private sentBefore = -1;
  // When each change was last extended, by sequence number.
  private readonly touched = new Map<number, number>();

  // Unsent changes the authority would refuse after the remote changes they were rebased over, with the reason.
  private readonly conflicts = new Map<number, string>();

  /**
   * @param conflictOf - Tells why an unsent change cannot follow a remote change the authority will not see as
   * concurrent with it, once the change is rebased and submitted against the newer version; null when it can.
   */
  constructor(private readonly conflictOf: (change: Delta, remote: Delta) => string | null = () => null) {}

  /**
   * Takes the oldest unsent change that conflicted with remote changes.
   *
   * @returns Its sequence number and the reason, or undefined.
   */
  takeConflict(): { readonly seq: number; readonly reason: string } | undefined {
    const change = this.changes.find((item) => this.conflicts.has(item.seq) && !this.isSent(item.seq));
    const reason = change === undefined ? undefined : this.conflicts.get(change.seq);
    this.conflicts.clear();
    return change === undefined || reason === undefined ? undefined : { seq: change.seq, reason };
  }

  /** Number of unconfirmed changes. */
  get length(): number {
    return this.changes.length;
  }

  /** Unconfirmed changes in order. */
  get list(): readonly Change[] {
    return this.changes;
  }

  /**
   * Returns the oldest unconfirmed change.
   *
   * @returns Change, or undefined when nothing is pending.
   */
  head(): Change | undefined {
    return this.changes[0];
  }

  /**
   * Appends a captured change.
   *
   * @param delta - Change.
   * @param at - Capture time.
   * @param undo - Whether the change undoes or redoes earlier work.
   * @param activity - The editor's hint for the record.
   */
  add(delta: Delta, at = 0, undo = false, activity?: ActivityHint): void {
    this.touched.set(this.nextSeq, at);
    this.changes.push({ seq: this.nextSeq++, delta, ...(undo ? { undo: true as const } : {}), ...(activity === undefined ? {} : { activity }) });
  }

  /**
   * Returns the newest change that has not been sent, with when it was last extended.
   *
   * @returns Change and time, or undefined when the newest change was sent or none exists.
   */
  unsentTail(): { readonly change: Change; readonly at: number } | undefined {
    const change = this.changes[this.changes.length - 1];
    if (change === undefined || this.isSent(change.seq)) return undefined;
    return { change, at: this.touched.get(change.seq) ?? 0 };
  }

  /**
   * Replaces the newest change with its merge with later typing, keeping its sequence number.
   *
   * @param delta - Merged change.
   * @param at - Time of the later typing.
   */
  mergeTail(delta: Delta, at: number): void {
    const last = this.changes[this.changes.length - 1]!;
    this.changes[this.changes.length - 1] = { ...last, delta };
    this.touched.set(last.seq, at);
  }

  /**
   * Marks the oldest unconfirmed changes as sent.
   *
   * @param count - How many to send; all by default.
   * @returns The changes to submit.
   */
  submit(count = this.changes.length): readonly Change[] {
    const changes = this.changes.slice(0, Math.max(0, count));
    this.sentBefore = this.sent;
    this.sent = changes[changes.length - 1]?.seq ?? this.sent;
    return changes;
  }

  /**
   * Applies the outcome of the last submission: a rejected change and the
   * unprocessed ones after it are no longer with the authority.
   *
   * @param result - Outcome.
   */
  resolve(result: SubmitResult): void {
    if (result.stale === true) this.sent = this.sentBefore;
    else if (result.rejected !== undefined) this.sent = Math.min(this.sent, result.rejected.seq - 1);
  }

  /**
   * Tells whether the authority may have accepted a change.
   *
   * @param seq - Sequence number.
   * @returns Whether the client must not withdraw it.
   */
  isSent(seq: number): boolean {
    return seq <= this.sent;
  }

  /**
   * Removes the oldest change once the authority's log confirms it.
   *
   * @returns The confirmed change.
   */
  confirm(): Change {
    const change = this.changes.shift()!;
    this.touched.delete(change.seq);
    return change;
  }

  /**
   * Replaces the changes after a rebuild.
   *
   * @param changes - Kept changes.
   */
  replace(changes: readonly Change[]): void {
    this.changes = [...changes];
  }

  /** Drops every unconfirmed change, after a reset to the authority's document. */
  clear(): void {
    this.changes = [];
    this.sent = this.nextSeq - 1;
    this.sentBefore = this.sent;
  }

  /**
   * Transforms the changes over a remote change and returns that change
   * rebased over them.
   *
   * @param delta - Remote change against the confirmed document.
   * @param part - Which changes: all, only the sent ones, or only the unsent ones after them.
   * @returns The remote change, applicable after the chosen changes.
   */
  rebase(delta: Delta, part: "all" | "sent" | "unsent" = "all"): Delta {
    let remote = delta;
    this.changes = this.changes.map((change) => {
      const sent = this.isSent(change.seq);
      if ((part === "sent" && !sent) || (part === "unsent" && sent)) return change;
      // An unsent change is checked here as the server checks a sent one (proposal 7, 5.6): once rebased, the server no longer sees these as concurrent.
      const report = change.undo === true && !sent ? { swallowed: false } : undefined;
      const stale = sent ? null : this.conflictOf(change.delta, delta);
      const mine = transform(remote, change.delta, true, report);
      if (report?.swallowed === true) this.conflicts.set(change.seq, UNDO_CONFLICT);
      else if (stale !== null) this.conflicts.set(change.seq, stale);
      remote = transform(change.delta, remote, false);
      return { ...change, delta: mine };
    });
    return remote;
  }

  /**
   * Counts the changes not sent yet.
   *
   * @returns Unsent changes.
   */
  get unsent(): number {
    return this.changes.filter((change) => !this.isSent(change.seq)).length;
  }

}

import type { SubmitResult } from "../authority/types";
import type { ClientMessage, Outcome, Receipt, WireEntry } from "../protocol/types";
import type { EntryFacts } from "../records/types";
import type { LinearActor, StoredEntry, SubmitLimits } from "./types";

type Submit = Extract<ClientMessage, { type: "submit" }>;

/**
 * The receipt refusing a submission over its budget, before it is queued. A
 * single change may exceed the batch budget up to its own limit.
 *
 * @param message - Submission.
 * @param bytes - Its serialized size.
 * @param limits - Budgets.
 * @param version - Room version.
 * @returns Receipt rejecting the first change, or null when the submission fits.
 */
export function oversizedReceipt(message: Submit, bytes: number, limits: SubmitLimits, version: number): Receipt | null {
  const single = message.changes.length <= 1;
  if (message.changes.length <= limits.changes && bytes <= (single ? limits.change : limits.bytes)) return null;
  const reason = single ? "change-too-large" : "batch-too-large";
  return { attempt: message.attempt, version,
    outcomes: message.changes.map((change, index): Outcome => index === 0 ? { seq: change.seq, status: "rejected", reason } : { seq: change.seq, status: "unprocessed" }) };
}

/**
 * The receipt of an evaluated submission: each change accepted, rejected or unprocessed (R2).
 *
 * @param message - Submission.
 * @param result - Authority outcome.
 * @returns Receipt.
 */
export function receiptOf(message: Submit, result: SubmitResult): Receipt {
  const outcomes = message.changes.map((change): Outcome => result.accepted.includes(change.seq) ? { seq: change.seq, status: "accepted" }
    : result.rejected?.seq === change.seq ? { seq: change.seq, status: "rejected", reason: result.rejected.reason } : { seq: change.seq, status: "unprocessed" });
  return { attempt: message.attempt, version: result.version, outcomes };
}

/**
 * Adds the record facts that are stored but not broadcast (R20).
 *
 * @param wire - Chained entries.
 * @param message - Submission carrying the operation hints.
 * @param actor - Who made the changes.
 * @param at - Acceptance time.
 * @param facts - What each entry changed, when the room keeps records.
 * @returns Entries to store.
 */
export function storedEntries(wire: readonly WireEntry[], message: Submit, actor: LinearActor, at: number, facts?: readonly EntryFacts[]): StoredEntry[] {
  const activity = new Map(message.changes.map((change) => [change.seq, change.activity]));
  return wire.map((entry, index) => {
    const hint = activity.get(entry.seq), fact = facts?.[index];
    return { ...entry, actor: actor.id, actorName: actor.name, acceptedAt: at, ...(hint === undefined ? {} : { activity: hint }), ...(fact === undefined ? {} : { facts: fact }) };
  });
}

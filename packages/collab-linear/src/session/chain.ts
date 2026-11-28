import type { LogEntry } from "../authority/types";
import { chainEntry } from "../protocol/hash";
import type { Outcome, Receipt, WireEntry } from "../protocol/types";
import type { SubmitResult } from "../authority/types";
import { decodeEntry } from "../protocol/entries";

/**
 * Decodes entries and checks each against the hash chain (6.1). A broken
 * link means the client forked from the room or the room went back; either
 * way the client resets (R7).
 *
 * @param previous - Hash at the version before the first entry.
 * @param entries - Wire entries in order.
 * @returns Decoded entries and the hash after them, or null when a hash does not match.
 */
export function verifyChain(previous: string, entries: readonly WireEntry[]): { readonly entries: LogEntry[]; readonly hash: string } | null {
  let hash = previous;
  const decoded: LogEntry[] = [];
  for (const wire of entries) {
    const entry = decodeEntry(wire);
    hash = chainEntry(hash, entry);
    if (hash !== wire.hash) return null;
    decoded.push(entry);
  }
  return { entries: decoded, hash };
}

/**
 * Whether a receipt finished its attempt by itself (R3): it rejected a change
 * or left changes unprocessed. A receipt accepting everything only completes
 * once the entries confirm every change.
 *
 * @param receipt - Receipt.
 * @returns Whether some change was not accepted.
 */
export function failedReceipt(receipt: Receipt): boolean {
  return receipt.outcomes.some((outcome) => outcome.status !== "accepted");
}

/**
 * Translates a receipt to the client's submission outcome. Changes left
 * unprocessed without a rejection were made on a stale base.
 *
 * @param receipt - Receipt.
 * @returns Outcome for `LinearClient.receive`.
 */
export function receiptResult(receipt: Receipt): SubmitResult {
  const accepted = receipt.outcomes.filter((outcome) => outcome.status === "accepted").map((outcome) => outcome.seq);
  const rejected = receipt.outcomes.find((outcome): outcome is Extract<Outcome, { status: "rejected" }> => outcome.status === "rejected");
  if (rejected !== undefined) return { accepted, rejected: { seq: rejected.seq, reason: rejected.reason }, version: receipt.version };
  return receipt.outcomes.some((outcome) => outcome.status === "unprocessed") ? { accepted, version: receipt.version, stale: true } : { accepted, version: receipt.version };
}

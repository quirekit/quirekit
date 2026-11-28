import { entryDeltas } from "../authority/rebase";
import type { LogEntry } from "../authority/types";
import { samePatch } from "../delta/builder";
import { compose } from "../delta/compose";
import { sameShape } from "../delta/shape";
import type { Delta, KeyApplicability } from "../types";
import type { AcceptedHistory } from "./positions/history";
import type { PendingQueue } from "./pending/queue";
import type { ConfirmedDocument } from "./recovery/withdraw";

/** Entries folded into a client's state. */
export interface Integrated {
  /** Entries consumed. */
  readonly count: number;
  /** Remote changes rebased onto the pending work, in order. */
  readonly remote: Delta[];
  /** Whether an own confirmed change did not equal the local change; the client must reset. */
  readonly mismatch: boolean;
}

/**
 * Integrates accepted entries into the client's state. Own entries confirm
 * the queue head and must equal it; the server's correction in an own entry
 * applies as a remote change. Catching up runs in two parts (proposal 6.4):
 * up to the last own entry every remote entry is rebased over the whole
 * queue, as the server does; after it, sent changes still meet each entry
 * alone, since the server will transform them the same way, while the
 * unsent changes meet the rest composed into one change.
 *
 * @param id - This client's id.
 * @param entries - Entries after the client's version, in order.
 * @param pending - Unconfirmed changes.
 * @param confirmed - Confirmed document.
 * @param history - Accepted history for positions.
 * @param applies - Key applicability, used to compose entries.
 * @returns How many entries were integrated, the rebased remote changes, and whether an own entry mismatched.
 */
export function integrateEntries(id: string, entries: readonly LogEntry[], pending: PendingQueue,
  confirmed: ConfirmedDocument, history: AcceptedHistory, applies: KeyApplicability): Integrated {
  const remote: Delta[] = [];
  let count = 0;
  let lastOwn = -1;
  entries.forEach((entry, index) => { if (entry.client === id) lastOwn = index; });
  for (const entry of entries.slice(0, lastOwn + 1)) {
    count++;
    const deltas = entryDeltas(entry);
    for (const delta of deltas) confirmed.push(delta);
    history.push(deltas);
    const head = pending.head();
    if (entry.client === id && head !== undefined && head.seq <= entry.seq) {
      if (head.seq !== entry.seq || !sameDelta(head.delta, entry.delta)) return { count, remote, mismatch: true };
      pending.confirm();
      if (entry.repair !== undefined) remote.push(pending.rebase(entry.repair));
      continue;
    }
    for (const delta of deltas) remote.push(pending.rebase(delta));
  }
  const rest = entries.slice(lastOwn + 1);
  const composeRest = rest.length > 1 && pending.unsent > 0;
  let combined: Delta | undefined;
  for (const entry of rest) {
    count++;
    const deltas = entryDeltas(entry);
    for (const delta of deltas) confirmed.push(delta);
    history.push(deltas);
    for (const delta of deltas) {
      if (!composeRest) { remote.push(pending.rebase(delta)); continue; }
      const past = pending.rebase(delta, "sent");
      combined = combined === undefined ? past : compose(combined, past, applies);
    }
  }
  if (combined !== undefined) remote.push(pending.rebase(combined, "unsent"));
  return { count, remote, mismatch: false };
}

/**
 * Compares two deltas op by op.
 *
 * @param left - First delta.
 * @param right - Second delta.
 * @returns Whether both describe the same change.
 */
function sameDelta(left: Delta, right: Delta): boolean {
  if (left.ops.length !== right.ops.length || !samePatch(left.root, right.root)) return false;
  return left.ops.every((op, index) => {
    const other = right.ops[index]!;
    if ("retain" in op) return "retain" in other && op.retain === other.retain && samePatch(op.patch, other.patch);
    if ("delete" in op) return "delete" in other && op.delete === other.delete && (op.structural === true) === (other.structural === true) && sameShape(op.shape, other.shape);
    return "insert" in other && JSON.stringify(op.insert) === JSON.stringify(other.insert);
  });
}

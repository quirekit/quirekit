import type { Node } from "@quirekit/pm-model";
import { closeHistory } from "@quirekit/pm-history";
import type { Transaction } from "@quirekit/pm-state";
import { diffDocuments } from "../diff/docs";
import { captureChange } from "./capture";
import type { ClientCore } from "./core";

/** Transaction metadata marking changes this binding applied itself. */
export const remoteMeta = "collabLinearRemote";

/**
 * Dispatches a binding-owned transaction, then captures plugin follow-ups.
 *
 * @param core - Client state.
 * @param transaction - Transaction.
 * @param target - Document the transaction produces.
 * @param undoable - Whether it is the member's own work, made on their behalf, and joins their undo history as one step.
 * @returns False when the editor refused the transaction.
 */
export function dispatchOwn(core: ClientCore, transaction: Transaction, target: Node, undoable = false): boolean {
  if (undoable) closeHistory(transaction); else markOwn(transaction);
  core.applying = true;
  const before = core.host.getState().doc;
  const started = core.host.measure === undefined ? 0 : performance.now();
  try { core.host.dispatch(transaction); } finally { core.applying = false; }
  core.host.measure?.("dispatch", performance.now() - started);
  // A refused result leaves the shadow alone: capturing now would turn the refusal into a change undoing others' work.
  if (transaction.docChanged && core.host.getState().doc === before) { core.counters.refused++; return false; }
  core.shadow = target;
  const after = core.host.getState().doc;
  if (after === target || after.eq(target)) core.repeatedFollowUp = null; else noteFollowUp(core, target, after);
  captureChange(core);
  return true;
}

/**
 * Marks a transaction as the binding's own: outside the undo history and recognizable as collaboration.
 *
 * @param transaction - Transaction.
 * @returns The same transaction.
 */
export function markOwn(transaction: Transaction): Transaction {
  return transaction.setMeta("addToHistory", false).setMeta(remoteMeta, true);
}

/**
 * Judges a change local plugins appended to a binding transaction. Without
 * local work the server's result was already normalized, so the plugin's
 * rules differ from the server's (D9); over local work it can be a genuine
 * normalization and is captured like typing, unless the same one repeats.
 * Stopping is on unless the host turns it off.
 *
 * @param core - Client state.
 * @param target - Document the binding transaction produced.
 * @param after - Document after the plugins' follow-ups.
 */
function noteFollowUp(core: ClientCore, target: Node, after: Node): void {
  core.counters.followUps++;
  const key = JSON.stringify(diffDocuments(after.type.schema, target, after));
  const count = core.repeatedFollowUp?.key === key ? core.repeatedFollowUp.count + 1 : 1;
  core.repeatedFollowUp = { key, count };
  if (core.host.strictFollowUps !== false && (core.pending.length === 0 || count >= 3)) { core.stopped = true; core.failure = "incompatible-plugins"; }
}

/**
 * Forgets the editor's undo history: after the binding removed or replaced
 * local work, undoing would put it back a second time (ADR 0009).
 *
 * @param core - Client state.
 */
export function forgetHistory(core: ClientCore): void {
  core.host.clearHistory?.();
}

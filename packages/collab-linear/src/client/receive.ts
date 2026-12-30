import type { LogEntry, SubmitResult, Submission } from "../authority/types";
import { createApplicability } from "../tokens/attrs";
import { captureChange } from "./capture";
import type { ClientCore } from "./core";
import { integrateEntries } from "./integrate";
import { fitBudget } from "./pending/budget";
import { applyRemote, rebuild, reset, settle, type SettleOutcome } from "./recovery/recover";
import { madeFor } from "../protocol/behalf";
import type { AuthoritySnapshot, SubmissionBudget } from "./types";

/**
 * Builds the submission of the oldest unconfirmed changes. When work was
 * captured while the check was deferred, the check runs first, so work made
 * on top of a drifted projection is never sent; changes captured before the
 * deferral do not depend on the projection and need no check per batch.
 *
 * @param core - Client state.
 * @param budget - Most changes and bytes one submission carries (R9).
 * @returns Submission, or null when nothing can be sent.
 */
export function buildSubmission(core: ClientCore, budget: SubmissionBudget | undefined): Submission | null {
  captureChange(core);
  if (core.capturedUnsettled && !core.stopped && !core.resetting && settle(core, true) === "failed" && !rebuild(core, undefined)) reset(core, () => null);
  if (core.stopped || core.resetting || core.host.readOnly === true || core.pending.length === 0) return null;
  return { client: core.id, version: core.version, changes: core.pending.submit(budget === undefined ? undefined : fitBudget(core.pending.list, budget)) };
}

/**
 * Integrates accepted entries and the outcome of this client's submission. Entries made on the member's behalf are
 * integrated one at a time, as if each had arrived by itself, so that each is one step of the member's undo history.
 *
 * @param core - Client state.
 * @param entries - Entries after the client's version, in order.
 * @param result - Outcome of the last submission, if any.
 * @param snapshot - Authority state for a reset, or null while the host fetches it.
 */
export function receiveEntries(core: ClientCore, entries: readonly LogEntry[], result: SubmitResult | undefined, snapshot: () => AuthoritySnapshot | null): void {
  const { actor } = core.host, resets = core.counters.resets;
  let start = 0;
  if (actor !== undefined) for (const [index, entry] of entries.entries()) {
    if (!madeFor(entry.client, actor)) continue;
    if (index > start) receiveRun(core, entries.slice(start, index), undefined, snapshot);
    start = index + 1;
    if (core.counters.resets === resets) receiveRun(core, [entry], start === entries.length ? result : undefined, snapshot, true);
    // The document of a reset has the entries after it already.
    if (core.counters.resets !== resets) return;
  }
  if (start === 0 || start < entries.length) receiveRun(core, entries.slice(start), result, snapshot);
}

/**
 * Integrates one run of entries and the outcome of this client's submission.
 * A rejected change, or a pending change that no longer fits after remote
 * changes, is dropped on its own and the changes after it stay pending;
 * only when that fails does the editor reset to the authority's document.
 *
 * @param core - Client state.
 * @param entries - Entries after the client's version, in order.
 * @param result - Outcome of the last submission, if any.
 * @param snapshot - Authority state for a reset, or null while the host fetches it.
 * @param undoable - Whether the entries were made on the member's behalf.
 */
function receiveRun(core: ClientCore, entries: readonly LogEntry[], result: SubmitResult | undefined, snapshot: () => AuthoritySnapshot | null, undoable = false): void {
  // While resetting, late results and entries describe a state the reset replaces.
  if (core.stopped || core.resetting) return;
  captureChange(core);
  const started = core.host.measure === undefined ? 0 : performance.now();
  const integrated = integrateEntries(core.id, entries, core.pending, core.confirmed, core.history, createApplicability(core.host.getState().schema));
  core.host.measure?.("integrate", performance.now() - started);
  core.version += integrated.count;
  if (integrated.mismatch) {
    core.counters.mismatched++;
    reset(core, snapshot);
    return;
  }
  if (result !== undefined) core.pending.resolve(result);
  // One dispatch for the whole batch: plugins see the authority's normalized result, not intermediate states.
  const broken = integrated.remote.length > 0 && !applyRemote(core, integrated.remote, undoable);
  // An unsent change the server would refuse once it follows these entries is withdrawn locally.
  const conflict = core.pending.takeConflict();
  const rejected = result?.rejected?.seq ?? conflict?.seq;
  const reason = result?.rejected?.reason ?? conflict?.reason;
  if (rejected !== undefined) core.counters.rejected++;
  if (result?.rejected === undefined && conflict !== undefined) core.host.withdrew?.(conflict.reason);
  const check = !broken && rejected === undefined && (entries.length > 0 || core.unsettled);
  const outcome: SettleOutcome | undefined = check ? settle(core) : undefined;
  // Local work that cannot stand on the new shared document is dropped, never the shared document undone.
  if ((broken || rejected !== undefined || outcome === "failed") && !rebuild(core, rejected, reason)) { reset(core, snapshot); return; }
  // Sharing the editor's document object lets later checks skip unchanged subtrees; only a verified, fully confirmed one is shared.
  if (outcome === "verified" && core.pending.length === 0 && core.shadow === core.host.getState().doc) core.confirmed.reset(core.shadow);
}

/**
 * Undoes one unsent change locally and keeps the later ones, as a rejection would.
 *
 * @param core - Client state.
 * @param seq - Unsent change.
 * @param reason - Reason reported with the recovery branch.
 * @returns Whether the change was withdrawn; false when it was sent or the client had to reset.
 */
export function withdrawUnsent(core: ClientCore, seq: number, reason: string): boolean {
  if (core.stopped || core.resetting || core.pending.isSent(seq) || !core.pending.list.some((change) => change.seq === seq)) return false;
  if (rebuild(core, seq, reason)) return true;
  reset(core, () => null);
  return false;
}

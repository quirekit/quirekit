import type { Node } from "@quirekit/pm-model";
import { applyToDocument } from "../../delta/window";
import { diffDocuments } from "../../diff/docs";
import { projectDelta, projectDeltas } from "../../project/project";
import type { Delta } from "../../types";
import type { ClientCore } from "../core";
import { dispatchOwn, forgetHistory, markOwn } from "../dispatch";
import { withdrawRefused } from "./locate";
import type { AuthoritySnapshot } from "../types";
import { rebuildPending } from "./withdraw";

/** Unconfirmed changes above which the expected document is checked only once the backlog shrinks. */
const SETTLE_LIMIT = 64;
/** Shortest time between checks while work is unconfirmed: a busy room broadcasts faster than a whole-document check is worth repeating. */
const SETTLE_INTERVAL_MS = 250;

/** Result of checking the editor against the expected document. */
export type SettleOutcome = "verified" | "deferred" | "failed";

/**
 * Makes the editor's document exactly the authority's with the unconfirmed
 * changes on top. The authority rebases those changes the same way, so the
 * documents agree by construction rather than by the convergence of every
 * transform; a projection that drifted is corrected here. With a backlog
 * above `SETTLE_LIMIT` the check waits until confirmations shrink it, so a
 * long offline backlog may show a drifted prediction until then.
 *
 * @param core - Client state.
 * @param force - Checks even above the backlog limit, as a submission after a deferred check must.
 * @returns Whether the editor now shows the expected document, the check was deferred, or it failed.
 */
export function settle(core: ClientCore, force = false): SettleOutcome {
  // Replaying a long backlog on every receive costs more than typing; it is checked once the backlog shrinks.
  const now = core.host.now?.() ?? Date.now();
  const throttled = core.pending.length > 0 && now - core.lastSettled < SETTLE_INTERVAL_MS;
  if (!force && (core.pending.length > SETTLE_LIMIT || throttled)) { core.unsettled = true; return "deferred"; }
  core.lastSettled = now;
  core.unsettled = false;
  core.capturedUnsettled = false;
  const state = core.host.getState();
  const started = core.host.measure === undefined ? 0 : performance.now();
  let expected: Node;
  try {
    expected = core.confirmed.materialize(state.schema);
    for (const change of core.pending.list) expected = applyToDocument(state.schema, expected, change.delta);
  } catch {
    return "failed";
  }
  const same = expected.eq(state.doc);
  core.host.measure?.("settle", performance.now() - started);
  if (same) return "verified";
  core.counters.corrected++;
  const projection = projectDelta(state, diffDocuments(state.schema, state.doc, expected));
  if (!dispatchOwn(core, projection.transaction, projection.target)) return "failed";
  forgetHistory(core);
  return "verified";
}

/**
 * Replays pending work on the authority's document, dropping what cannot stand.
 *
 * @param core - Client state.
 * @param rejected - Sequence number the authority rejected, if any.
 * @param reason - The authority's reason for the rejection.
 * @returns False when the client must reset instead.
 */
export function rebuild(core: ClientCore, rejected: number | undefined, reason?: string): boolean {
  const state = core.host.getState();
  try {
    const confirmed = core.confirmed.materialize(state.schema);
    const rebuilt = rebuildPending(state.schema, confirmed, core.pending.list, rejected);
    // A change the authority may have accepted is decided by the authority alone; dropping it here would diverge.
    if (rebuilt.dropped.some((seq) => seq !== rejected && core.pending.isSent(seq))) return false;
    const projection = projectDelta(state, diffDocuments(state.schema, state.doc, rebuilt.target));
    if (rejected === undefined && core.host.admits?.(markOwn(projection.transaction)) === false) return withdrawRefused(core, confirmed);
    core.pending.replace(rebuilt.pending);
    core.counters.withdrawn += rebuilt.dropped.length;
    if (rebuilt.dropped.length > 0) core.host.recover?.({ cause: rejected !== undefined ? "rejected" : "withdrawn", doc: state.doc, changes: rebuilt.dropped.length, reason });
    if (!dispatchOwn(core, projection.transaction, projection.target)) return false;
    if (rebuilt.dropped.length > 0) forgetHistory(core);
    return true;
  } catch {
    return false;
  }
}

/**
 * Applies rebased remote changes to the editor in one transaction.
 *
 * @param core - Client state.
 * @param remote - Remote changes in order, each relative to the previous result.
 * @param undoable - Whether they were made on the member's behalf.
 * @returns False when the result could not be applied locally.
 */
export function applyRemote(core: ClientCore, remote: readonly Delta[], undoable = false): boolean {
  const state = core.host.getState();
  try {
    const started = core.host.measure === undefined ? 0 : performance.now();
    const projection = projectDeltas(state, remote);
    core.host.measure?.("project", performance.now() - started);
    core.counters.remote += remote.length;
    if (!projection.exact) core.counters.inexact++;
    return dispatchOwn(core, projection.transaction, projection.target, undoable);
  } catch {
    return false;
  }
}

/**
 * Replaces local state with the authority's document, dropping unconfirmed changes.
 *
 * @param core - Client state.
 * @param snapshot - Authority document and version.
 */
export function adopt(core: ClientCore, snapshot: AuthoritySnapshot): void {
  core.counters.resets++;
  core.resetting = false;
  // Replies to the old id may still arrive; a new id keeps them from being taken for this client's own work.
  core.id = `${core.rootId}~${core.counters.resets}`;
  const state = core.host.getState();
  // Unconfirmed work, captured or not, is about to go; the document holding it stays readable for recovery.
  const discarded = core.pending.length > 0 || state.doc !== core.shadow ? { doc: state.doc, changes: core.pending.length } : null;
  core.pending.clear();
  core.version = snapshot.version;
  const projection = projectDelta(state, diffDocuments(state.schema, state.doc, snapshot.doc));
  // The projected target is in this editor's schema; the snapshot may come from another schema instance.
  if (!dispatchOwn(core, projection.transaction, projection.target)) {
    // The editor refused the authority's document: the client cannot follow the room and stops.
    core.stopped = true;
    core.failure = "editor-refused-reset";
    core.lastDiscarded = { doc: state.doc, changes: discarded?.changes ?? 0 };
    core.host.recover?.({ cause: "reset", doc: state.doc, changes: discarded?.changes ?? 0 });
    return;
  }
  if (discarded !== null) { core.lastDiscarded = discarded; core.host.recover?.({ cause: "reset", ...discarded }); }
  core.confirmed.reset(projection.target);
  core.history.reset(snapshot.version);
  forgetHistory(core);
}

/**
 * Resets to the authority's document now, or waits for it in the resetting
 * state when the host has to fetch it first.
 *
 * @param core - Client state.
 * @param snapshot - Authority state, or null while the host fetches it.
 */
export function reset(core: ClientCore, snapshot: () => AuthoritySnapshot | null): void {
  const fetched = snapshot();
  if (fetched === null) core.resetting = true; else adopt(core, fetched);
}


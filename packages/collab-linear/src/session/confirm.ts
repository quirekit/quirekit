import type { Receipt, ServerMessage, WireEntry } from "../protocol/types";
import { failedReceipt, receiptResult, verifyChain } from "./chain";
import type { SessionCore } from "./types";

/**
 * Applies entries that continue the client's version and caches those past a
 * gap while one pull fetches it (R4). Every entry is checked against the hash
 * chain; a broken link asks for a snapshot (R7).
 *
 * @param core - Session state.
 * @param start - Version of the first entry.
 * @param wire - Entries.
 */
export function ingest(core: SessionCore, start: number, wire: readonly WireEntry[]): void {
  const version = core.client.stats.version;
  if (start > version) {
    if (!core.pulls.cache(start, wire)) { core.pulls.pull(-1); return; }
    core.pulls.pull(version);
    return;
  }
  const fresh = wire.slice(version - start);
  if (fresh.length > 0) {
    const verified = verifyChain(core.hash!, fresh);
    if (verified === null) { core.pulls.pull(-1); return; }
    core.client.receive(verified.entries, undefined, () => null);
    if (core.client.resetting || core.client.failed) { afterReset(core); return; }
    core.hash = verified.hash;
    progress(core);
  }
  const next = core.pulls.take(core.client.stats.version);
  if (next !== undefined) ingest(core, next.start, next.entries);
}

/**
 * Completes the in-flight submission once entries confirmed every change it
 * carried (R3), or applies its held failed receipt once the client reached
 * that receipt's version; pulls when the client is behind its watermark.
 *
 * @param core - Session state.
 */
export function progress(core: SessionCore): void {
  const inflight = core.inflight;
  const version = core.client.stats.version;
  if (inflight !== null && inflight.pending !== null && version >= inflight.pending.version) { finish(core, inflight.pending); return; }
  const oldest = core.client.oldestPending;
  if (inflight !== null && inflight.pending === null && (oldest === undefined || oldest > inflight.lastSeq)) {
    inflight.answered(); core.inflight = null;
    core.watermark = Math.max(core.watermark, version);
  }
  if (version < core.watermark && core.pulls.outstanding === null) core.pulls.pull(version);
  core.schedule();
}

/**
 * Handles the receipt of the in-flight attempt. One that accepted everything
 * only raises the watermark; the entries still complete the attempt.
 *
 * @param core - Session state.
 * @param receipt - Receipt.
 */
export function result(core: SessionCore, receipt: Extract<ServerMessage, { type: "result" }> | Receipt): void {
  const inflight = core.inflight!;
  inflight.answered();
  core.watermark = Math.max(core.watermark, receipt.version);
  if (!failedReceipt(receipt)) { progress(core); return; }
  // A failed receipt waits for the entries before its version: its accepted prefix is confirmed first.
  inflight.pending = receipt;
  if (core.client.stats.version >= receipt.version) finish(core, receipt);
  else core.pulls.pull(core.client.stats.version);
}

/**
 * Applies a failed receipt the client caught up to: the rejected change is
 * withdrawn and the unprocessed ones wait for the next attempt.
 *
 * @param core - Session state.
 * @param receipt - Failed receipt.
 */
function finish(core: SessionCore, receipt: Receipt): void {
  core.inflight = null;
  const outcome = receiptResult(receipt);
  core.client.receive([], outcome, () => null);
  if (outcome.rejected !== undefined) core.events.rejected?.(outcome.rejected.reason);
  if (core.client.resetting || core.client.failed) { afterReset(core); return; }
  core.schedule();
}

/**
 * Resets to the room's document. A new client id needs its own hello, since
 * the room keys attempts and receipts by it.
 *
 * @param core - Session state.
 * @param doc - Room document JSON.
 * @param version - Its version.
 * @param hash - Its chain hash.
 */
export function adopt(core: SessionCore, doc: unknown, version: number, hash: string): void {
  const before = core.client.id, kept = core.client.discarded;
  core.client.adopt({ doc: core.options.parse(doc), version });
  core.hash = hash; core.watermark = version;
  core.inflight?.answered(); core.inflight = null;
  core.pulls.reset();
  // A first join replaces the placeholder document quietly, unless it discarded work typed before the welcome.
  if (!core.freshJoin || core.client.discarded !== kept) core.events.reset?.(core.closeReason ?? undefined);
  core.freshJoin = false;
  if (core.client.id !== before) core.sendHello(); else core.schedule();
}

/**
 * The kernel dropped its state: fetch the room's document, or stop when the
 * editor refused it.
 *
 * @param core - Session state.
 */
export function afterReset(core: SessionCore): void {
  core.inflight?.answered(); core.inflight = null;
  if (core.client.failed) { core.guard.stopEditing("stopped"); return; }
  core.pulls.pull(-1);
}

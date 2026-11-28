import { encodeWire } from "../wire/codec";
import { Inflight } from "./inflight";
import type { SessionCore } from "./types";

/**
 * Sends the oldest unconfirmed changes within the submission budget (R9),
 * once the previous submission completed and the client reached its
 * watermark (R1). During a drain an empty backlog ends the session.
 *
 * @param core - Session state.
 */
export function flush(core: SessionCore): void {
  if (!core.welcomed || core.inflight !== null || !core.guard.writable || core.client.stats.version < core.watermark) return;
  const submission = core.client.submission({ changes: core.limits.submitChanges, bytes: core.limits.submitBytes });
  if (submission === null) { if (core.draining && core.client.stats.pending === 0) core.drained(); return; }
  const message = { type: "submit" as const, generation: core.generation, attempt: core.newId(), version: submission.version,
    changes: submission.changes.map((change) => ({ seq: change.seq, delta: encodeWire(change.delta), ...(change.undo === true ? { undo: true as const } : {}),
      ...(change.activity === undefined ? {} : { activity: change.activity }) })) };
  core.inflight = new Inflight(message, submission.changes.at(-1)!.seq, core.clock, core.limits, () => core.link.replace("stalled"));
  transmit(core);
}

/**
 * Sends the in-flight submission unchanged and starts its upload deadline.
 *
 * @param core - Session state.
 */
export function transmit(core: SessionCore): void {
  const inflight = core.inflight;
  if (inflight === null || !core.welcomed) return;
  core.upload = core.link.send({ ...inflight.message, generation: core.generation });
  inflight.uploading();
}

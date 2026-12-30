import { OwnerFencedError, canonical, type AttemptRecord } from "@quirekit/collab-service";
import type { Change } from "../authority/types";
import type { ClientMessage, Receipt } from "../protocol/types";
import { decodeWire } from "../wire/codec";
import { oversizedReceipt, receiptOf, storedEntries } from "./receipts";
import type { LinearPeer, StoredEntry, SubmissionContext, SubmitLimits } from "./types";

type Submit = Extract<ClientMessage, { type: "submit" }>;

/**
 * A room's submissions: admission, the fair queue, evaluation, the durable
 * write and then the commit (R2, R9, R11). Repeats of an attempt get the
 * stored receipt; a failed write leaves the room unchanged and answers busy.
 */
export class RoomSubmissions {
  private readonly working = new Set<string>();
  private readonly limits: SubmitLimits & { readonly retry: number };

  /** @param room - The room's state, queue, connections and commit hook. */
  constructor(private readonly room: SubmissionContext) {
    const options = room.options;
    this.limits = { changes: options.maxChanges ?? 64, bytes: options.maxSubmitBytes ?? 1024 * 1024, change: options.maxChangeBytes ?? 4 * 1024 * 1024, ms: options.maxSubmitMs ?? 50, retry: options.retryMs ?? 1000 };
  }

  /** @param peer - Connection. @param message - Submission. @returns Completion once queued or answered. */
  async submit(peer: LinearPeer, message: Submit): Promise<void> {
    const room = this.room, send = room.peers.send.bind(room.peers);
    if (!peer.actor.writable) { send(peer, { type: "forbidden" }); return; }
    // A duplicate of an attempt still queued or executing waits for the first one's receipt.
    const key = `${peer.client}\n${message.attempt}`;
    if (this.working.has(key)) return;
    const stored = await room.options.store.lookup(peer.client, message.attempt);
    if (stored.expired === true) { peer.close("expired"); return; }
    if (stored.attempt !== null) { send(peer, { type: "result", ...stored.attempt.receipt }); return; }
    const request = canonical(message), bytes = new TextEncoder().encode(request).length;
    // One change may exceed the batch budget up to its own limit; the transport fragments it (R17).
    const refusal = oversizedReceipt(message, bytes, this.limits, room.state().version);
    if (refusal !== null) {
      const written = await this.write(peer, message, request, [], refusal);
      if (!room.closed()) send(peer, written ? { type: "result", ...refusal } : { type: "busy", attempt: message.attempt, retryMs: this.limits.retry });
      return;
    }
    if (this.working.has(key)) return;
    this.working.add(key);
    const admitted = room.queue.submit({ client: peer.client, attempt: message.attempt, bytes,
      moved: (position) => send(peer, { type: "queued", attempt: message.attempt, position }),
      dropped: () => this.working.delete(key),
      run: async () => {
        const written = await this.execute(peer, message, request).finally(() => this.working.delete(key));
        // Busy follows the cleanup, so an immediate retry of the attempt is not taken for a duplicate.
        if (!written) send(peer, { type: "busy", attempt: message.attempt, retryMs: this.limits.retry });
      } });
    if (!admitted) { this.working.delete(key); send(peer, { type: "busy", attempt: message.attempt, retryMs: this.limits.retry }); }
  }

  /**
   * Evaluates, writes and commits one submission; only for the item the queue is running.
   *
   * @param peer - Submitter.
   * @param message - Submission.
   * @param request - Its canonical form.
   * @returns False when the write failed and the submitter must retry.
   */
  async execute(peer: LinearPeer, message: Submit, request: string): Promise<boolean> {
    const room = this.room, state = room.state();
    if (room.closed() || message.generation !== state.generation) return true;
    room.peers.send(peer, { type: "started", attempt: message.attempt });
    const changes: Change[] = message.changes.map((change) => ({ seq: change.seq, delta: decodeWire(change.delta),
      ...(change.undo === true ? { undo: true as const } : {}), ...(change.activity === undefined ? {} : { activity: change.activity }) }));
    // A backlog yields the room after its budget, so other members' submissions interleave with it (R9).
    const started = performance.now(), budget = this.limits.ms;
    const evaluation = state.authority.evaluate({ client: peer.client, actor: peer.actor.id, version: message.version, changes }, { spent: () => performance.now() - started >= budget });
    const receipt = receiptOf(message, evaluation.result);
    const now = room.now(), start = state.version, wire = state.window.chain(evaluation.entries);
    const entries = storedEntries(wire, message, peer.actor, now, evaluation.facts);
    if (!await this.write(peer, message, request, entries, receipt)) return room.closed();
    // Memory, broadcast and the receipt follow the durable write, in that order (R11).
    state.commit(evaluation, wire, now);
    if (wire.length > 0) room.peers.broadcast({ type: "entries", start, entries: wire });
    room.peers.send(peer, { type: "result", ...receipt });
    if (wire.length > 0) await room.committed(state, entries, start + 1, now);
    return true;
  }

  /**
   * Writes an attempt's receipt and entries; a failed write leaves the room unchanged.
   *
   * @returns Whether the write succeeded; a fenced write closes the room.
   */
  private async write(peer: LinearPeer, message: Submit, request: string, entries: readonly StoredEntry[], receipt: Receipt): Promise<boolean> {
    const attempt: AttemptRecord<Receipt> = { clientId: peer.client, actorId: peer.actor.id, attemptId: message.attempt, request, receipt };
    try {
      await this.room.options.store.append({ attempt, operations: entries.map((entry) => String(entry.seq)), entries });
    } catch (error) {
      // A fenced write means another owner took the document: every connection reconnects there.
      if (error instanceof OwnerFencedError) this.room.close("authority-fenced");
      return false;
    }
    return true;
  }
}

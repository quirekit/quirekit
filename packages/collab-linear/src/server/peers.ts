import type { ClientMessage, Clock, PresenceRange, ServerMessage } from "../protocol/types";
import { PresenceLimit } from "./presence";
import type { LinearPeer, RoomMessage } from "./types";

/** The connections of a room, and what goes to them under the room's generation. */
export class RoomPeers {
  private readonly peers = new Set<LinearPeer>();
  private readonly presenceLimit: PresenceLimit;
  /** Connections whose caret the others may be showing. */
  private readonly shown = new WeakSet<LinearPeer>();

  /** @param generation - Reads the room's current generation. @param now - Clock for the presence limit. */
  constructor(private readonly generation: () => string, now: () => number) {
    this.presenceLimit = new PresenceLimit(now);
  }

  /** @returns Connections. */
  get size(): number { return this.peers.size; }

  /** @param peer - Connection that joined. */
  add(peer: LinearPeer): void { this.peers.add(peer); }

  /** @param peer - Connection. @returns Whether it is in the room. */
  has(peer: LinearPeer): boolean { return this.peers.has(peer); }

  /** @param peer - Connection that left; the others are told (R15). */
  leave(peer: LinearPeer): void {
    this.presenceLimit.forget(peer);
    if (!this.peers.delete(peer)) return;
    for (const other of this.peers) this.send(other, { type: "leave", client: peer.client });
  }

  /** @param peer - Recipient. @param message - Message without the generation. */
  send(peer: LinearPeer, message: RoomMessage): void {
    peer.send({ ...message, generation: this.generation() } as ServerMessage);
  }

  /** @param message - Message for every connection. @param except - Connection to skip. */
  broadcast(message: RoomMessage, except?: LinearPeer): void {
    for (const peer of this.peers) if (peer !== except) this.send(peer, message);
  }

  /** @param peer - Sender. @param message - Caret; forwarded with the actor's name, at most 20 a second per client (R15). */
  presence(peer: LinearPeer, message: Extract<ClientMessage, { type: "presence" }>): void {
    if (!this.peers.has(peer) || !this.presenceLimit.admit(peer)) return;
    const ranges = presenceRanges(message.ranges);
    this.shown.add(peer);
    this.broadcast({ type: "presence", client: peer.client, user: peer.actor.id, name: peer.actor.name, version: message.version, anchor: message.anchor, head: message.head, ...(ranges === undefined ? {} : { ranges }) }, peer);
  }

  /**
   * Tells the others to drop a caret. Only a caret that was forwarded is withdrawn, so the presence limit bounds
   * these messages too. It goes out as `leave`, which clients of every version understand.
   *
   * @param peer - Connection that stays in the room.
   */
  away(peer: LinearPeer): void {
    if (this.peers.has(peer) && this.shown.delete(peer)) this.broadcast({ type: "leave", client: peer.client }, peer);
  }

  /**
   * Announces a drain (R19) and closes every connection at the deadline.
   *
   * @param clock - Timers.
   * @param ms - Time clients get.
   * @returns Completion once the connections are closed.
   */
  drain(clock: Clock, ms: number): Promise<void> {
    this.broadcast({ type: "drain", deadline: clock.now() + ms });
    return new Promise((resolve) => clock.setTimeout(() => { this.close("drain"); resolve(); }, ms));
  }

  /** @param reason - Why every connection is closed. */
  close(reason: string): void {
    const peers = [...this.peers];
    this.peers.clear();
    for (const peer of peers) peer.close(reason);
  }
}

/** Most ranges one caret carries; a larger cell selection is drawn by its first ones. */
const MAX_PRESENCE_RANGES = 256;

/** @param ranges - Ranges a client sent. @returns The well-formed ones up to the limit, or undefined when there are none. */
function presenceRanges(ranges: unknown): PresenceRange[] | undefined {
  if (!Array.isArray(ranges)) return undefined;
  const valid = ranges.filter((range): range is PresenceRange => Array.isArray(range) && range.length === 2
    && Number.isInteger(range[0]) && Number.isInteger(range[1]) && range[0] >= 0 && range[0] <= range[1]).slice(0, MAX_PRESENCE_RANGES);
  return valid.length === 0 ? undefined : valid.map(([from, to]) => [from, to] as const);
}

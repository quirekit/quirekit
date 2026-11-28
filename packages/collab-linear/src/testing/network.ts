import { LinearConnection } from "../server/connection";
import type { LinearRoom } from "../server/room";
import type { ConnectionOptions } from "../server/types";
import type { SessionConnection, SessionHandlers, SessionTransport } from "../session/types";
import type { ManualClock } from "./clock";
import type { Carried, Faults, Pipe } from "./types";

/**
 * In-memory transport between sessions and a room with injectable faults:
 * delays, loss, duplication, reordering, targeted loss by message type,
 * cut connections and a stalled server that keeps answering heartbeats.
 */
export class FaultNetwork {
  /** Current faults; tests change them at any time. */
  faults: Faults = { minDelay: 0, maxDelay: 0, drop: 0, duplicate: 0, reorder: false, stall: false };
  /** Open and closed connections, in opening order. */
  readonly pipes: Pipe[] = [];
  /** Every frame offered to the network, delivered or not. */
  readonly carried: Carried[] = [];
  private seed: number;

  /**
   * @param clock - Manual clock.
   * @param room - Room the connections reach; `replaceRoom` swaps it for a restart.
   * @param options - Server connection options.
   * @param seed - Random seed.
   */
  constructor(private readonly clock: ManualClock, private room: LinearRoom, private readonly options: ConnectionOptions, seed = 1) {
    this.seed = seed;
  }

  /** @returns Transport for a session. */
  transport(): SessionTransport {
    return { open: (handlers) => this.open(handlers) };
  }

  /** @param room - Room after a server restart; every connection is cut. */
  replaceRoom(room: LinearRoom): void {
    this.room = room;
    for (const pipe of this.pipes) this.cut(pipe, "restart");
  }

  /** @param pipe - Connection to cut from the network side. @param reason - Reason both sides see. */
  cut(pipe: Pipe, reason = "network"): void {
    if (pipe.closed) return;
    pipe.closed = true;
    pipe.server.closedByClient();
    pipe.handlers.closed(reason);
  }

  /** Releases frames held during a stall. */
  release(): void {
    for (const pipe of this.pipes) for (const frame of pipe.held.splice(0)) if (!pipe.closed) pipe.server.receive(frame);
  }

  /** @returns A number in [0, 1) from the seeded generator. */
  random(): number {
    this.seed = (this.seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return this.seed / 2_147_483_648;
  }

  /** @param handlers - Client callbacks. @returns Client side of a new connection. */
  private open(handlers: SessionHandlers): SessionConnection {
    let pipe: Pipe;
    const lanes = { up: 0, down: 0 };
    const server = new LinearConnection(this.room, {
      send: (frame) => this.deliver(pipe, "down", frame, lanes, () => handlers.frame(frame)),
      close: (reason) => this.clock.setTimeout(() => { if (!pipe.closed) { pipe.closed = true; handlers.closed(reason); } }, this.faults.minDelay)
    }, this.options);
    pipe = { server, handlers, closed: false, held: [] };
    this.pipes.push(pipe);
    this.clock.setTimeout(() => { if (!pipe.closed) handlers.opened(); }, this.faults.minDelay);
    return {
      send: (frame) => this.deliver(pipe, "up", frame, lanes, () => {
        if (this.faults.stall && !frame.includes('"type":"ping"')) pipe.held.push(frame); else pipe.server.receive(frame);
      }),
      close: () => { if (!pipe.closed) { pipe.closed = true; pipe.server.closedByClient(); } }
    };
  }

  /**
   * Schedules one frame with the current faults.
   *
   * @param pipe - Connection.
   * @param direction - Up to the server or down to the client.
   * @param frame - Frame.
   * @param lanes - Last delivery time per direction, which keeps frames in order unless reordering.
   * @param arrive - Delivers it.
   */
  private deliver(pipe: Pipe, direction: "up" | "down", frame: string, lanes: { up: number; down: number }, arrive: () => void): void {
    const faults = this.faults;
    if (pipe.closed) return;
    this.carried.push({ pipe: this.pipes.indexOf(pipe), direction, type: /"type":"([a-z-]+)"/.exec(frame)?.[1] ?? "?", at: this.clock.now() });
    if (this.random() < faults.drop) return;
    if (faults.lose !== undefined) {
      const message = JSON.parse(frame) as { type: string } & Record<string, unknown>;
      if (faults.lose(direction, message)) return;
    }
    const copies = this.random() < faults.duplicate ? 2 : 1;
    for (let copy = 0; copy < copies; copy++) {
      const delay = faults.minDelay + Math.floor(this.random() * (faults.maxDelay - faults.minDelay + 1));
      let at = this.clock.now() + delay;
      if (direction === "up" && faults.upload !== undefined) at = Math.max(at, lanes.up) + Math.ceil(frame.length / faults.upload);
      if (!faults.reorder) { at = Math.max(at, lanes[direction]); lanes[direction] = at; }
      this.clock.setTimeout(() => { if (!pipe.closed) arrive(); }, at - this.clock.now());
    }
  }
}

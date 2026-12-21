import type { SessionConnection, SessionHandlers, SessionTransport } from "../session/types";
import type { ManualClock } from "../testing/clock";

/**
 * Wraps a transport with a constant one-way delay per direction and a switch
 * that takes the member offline: the open connection is cut and every
 * reconnect attempt fails after a second, as with no network at all.
 * Constant delays keep frames in order, as one TCP connection does.
 */
export class LaggedLink {
  /** Milliseconds from the client to the server. */
  up = 0;
  /** Milliseconds from the server to the client. */
  down = 0;
  /** Whether the member has no network. */
  private offline = false;
  /** Cuts the open connection, if any. */
  private cutCurrent: (() => void) | undefined;

  /** @param clock - Test clock. @param base - Transport to the room. */
  constructor(private readonly clock: ManualClock, private readonly base: SessionTransport) {}

  /** @returns Transport for the member's session. */
  transport(): SessionTransport {
    return { open: (handlers) => this.open(handlers) };
  }

  /** @param rtt - Round trip in milliseconds, split evenly over both directions. */
  setRtt(rtt: number): void {
    this.up = Math.floor(rtt / 2);
    this.down = rtt - this.up;
  }

  /** Loses the network: the connection drops at once and frames on the way are lost. */
  disconnect(): void {
    this.offline = true;
    this.cutCurrent?.();
    this.cutCurrent = undefined;
  }

  /** Restores the network; the session's next reconnect attempt succeeds. */
  reconnect(): void {
    this.offline = false;
  }

  /** @param handlers - Session callbacks. @returns Client side of the connection. */
  private open(handlers: SessionHandlers): SessionConnection {
    if (this.offline) {
      let closed = false;
      this.clock.setTimeout(() => { if (!closed) handlers.closed("offline"); }, 1_000);
      return { send: () => undefined, close: () => { closed = true; } };
    }
    let live = true;
    const later = (ms: number, run: () => void) => this.clock.setTimeout(() => { if (live) run(); }, ms);
    const inner = this.base.open({
      opened: () => later(this.down, () => handlers.opened()),
      frame: (frame) => later(this.down, () => handlers.frame(frame)),
      closed: (reason) => later(this.down, () => { live = false; handlers.closed(reason); })
    });
    this.cutCurrent = () => {
      if (!live) return;
      live = false;
      inner.close();
      handlers.closed("network");
    };
    return {
      send: (frame) => later(this.up, () => inner.send(frame)),
      close: () => { live = false; inner.close(); }
    };
  }
}

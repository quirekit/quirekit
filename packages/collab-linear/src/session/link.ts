import { FragmentAssembler, writeFrames } from "@quirekit/collab-service";
import { Timer } from "../protocol/clock";
import type { LinkHandlers, ResolvedLimits, SessionClock, SessionConnection, SessionTransport } from "./types";

/**
 * The session's connection: one at a time, with heartbeats and liveness
 * (R5), the fragment layer in both directions (R17), and reconnects with a
 * doubling delay. Closing a connection is final for it: late frames of a
 * replaced connection never reach the session.
 */
export class SessionLink {
  private connection: SessionConnection | null = null;
  private ready = false;
  private stopped = false;
  private assembler: FragmentAssembler;
  private heard = 0;
  private delay: number;
  private readonly beat: Timer;
  private readonly retry: Timer;
  private readonly sweep: Timer;

  /**
   * @param transport - Opens connections.
   * @param clock - Timers.
   * @param limits - Heartbeat, liveness, frame and reconnect limits.
   * @param handlers - Session callbacks.
   */
  constructor(private readonly transport: SessionTransport, private readonly clock: SessionClock,
    private readonly limits: ResolvedLimits, private readonly handlers: LinkHandlers) {
    this.assembler = this.newAssembler();
    this.delay = limits.reconnectMs;
    this.beat = new Timer(clock); this.retry = new Timer(clock); this.sweep = new Timer(clock);
  }

  /** @returns Whether a connection is open. */
  get connected(): boolean { return this.ready; }

  /** Opens the first connection. */
  start(): void { if (this.connection === null && !this.stopped) this.open(); }

  /** The session was welcomed: the next reconnect starts with the shortest delay again. */
  healthy(): void { this.delay = this.limits.reconnectMs; }

  /**
   * Sends a message, fragmented when it exceeds the frame limit.
   *
   * @param message - Message.
   * @returns Id of the fragmented message, or null when it went whole or nothing is connected.
   */
  send(message: unknown): string | null {
    if (!this.ready || this.connection === null) return null;
    const frames = writeFrames(message, this.limits.frameBytes);
    for (const frame of frames) this.connection.send(frame);
    return frames.length > 1 ? (JSON.parse(frames[0]!) as { id: string }).id : null;
  }

  /** @param reason - Why this side replaces the connection, such as a stalled stage. */
  replace(reason: string): void {
    if (this.connection === null) return;
    const connection = this.connection;
    this.drop(reason);
    connection.close();
  }

  /** Closes for good. */
  stop(): void {
    this.stopped = true;
    this.replace("stopped");
    this.retry.clear();
  }

  /** Opens a connection. */
  private open(): void {
    let connection: SessionConnection | null = null;
    const current = () => connection !== null && connection === this.connection;
    this.assembler = this.newAssembler();
    connection = this.transport.open({
      opened: () => { if (!current()) return; this.ready = true; this.heard = this.clock.now(); this.tick(); this.handlers.opened(); },
      frame: (frame) => { if (current()) this.frame(connection!, frame); },
      closed: (reason) => { if (current()) this.drop(reason); }
    });
    this.connection = connection;
  }

  /** @param connection - Connection the frame came on. @param frame - Frame text. */
  private frame(connection: SessionConnection, frame: string): void {
    this.heard = this.clock.now();
    let received;
    try { received = this.assembler.receive(frame); } catch { this.replace("bad-frame"); return; }
    if (received.ack !== undefined) connection.send(JSON.stringify(received.ack));
    if (received.acked !== undefined) this.handlers.acked(received.acked.id);
    if (received.message !== undefined) this.handlers.message(received.message);
    if (this.assembler.pendingBytes > 0 && !this.sweep.armed) this.sweep.set(this.limits.livenessMs, () => this.assembler.sweep());
  }

  /** Sends a heartbeat and checks liveness. */
  private tick(): void {
    this.beat.set(this.limits.pingMs, () => {
      if (!this.ready) return;
      if (this.clock.now() - this.heard >= this.limits.livenessMs) { this.replace("liveness"); return; }
      this.handlers.heartbeat();
      this.tick();
    });
  }

  /** @param reason - Why the connection ended. */
  private drop(reason: string): void {
    this.connection = null; this.ready = false;
    this.beat.clear(); this.sweep.clear();
    this.handlers.closed(reason);
    if (this.stopped) return;
    this.retry.set(this.delay, () => this.open());
    this.delay = Math.min(this.delay * 2, this.limits.reconnectMaxMs);
  }

  /** @returns Assembler for a new connection. */
  private newAssembler(): FragmentAssembler {
    // The receiving limit is the protocol's frame size, whatever this side sends with.
    return new FragmentAssembler({ maxFrameBytes: Math.max(this.limits.frameBytes, 1024 * 1024), idleMs: 30_000 }, () => this.clock.now());
  }
}

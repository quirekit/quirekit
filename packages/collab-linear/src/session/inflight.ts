import type { ClientMessage, Receipt } from "../protocol/types";
import { Timer } from "../protocol/clock";
import type { InflightStage, ResolvedLimits, SessionClock } from "./types";

/**
 * The client's one in-flight submission (R1) and its stage deadlines (R5):
 * uploading renews on fragment acknowledgements, queueing on a better queue
 * position, and execution runs from `started`. A stalled stage replaces the
 * connection; nothing is resent inside a connection except after `busy`.
 */
export class Inflight {
  /** Stage. */
  stage: InflightStage = "upload";
  /** A failed receipt waiting for the entries before its version. */
  pending: Receipt | null = null;
  private position = Number.POSITIVE_INFINITY;
  private readonly timer: Timer;

  /**
   * @param message - The submission, resent unchanged after a reconnect or `busy`.
   * @param lastSeq - Last sequence number it carries.
   * @param clock - Timers.
   * @param limits - Stage deadlines.
   * @param stalled - Replaces the connection when a stage stalls.
   */
  constructor(readonly message: Extract<ClientMessage, { type: "submit" }>, readonly lastSeq: number, clock: SessionClock,
    private readonly limits: ResolvedLimits, private readonly stalled: () => void) {
    this.timer = new Timer(clock);
  }

  /** @returns Attempt id. */
  get attempt(): string { return this.message.attempt; }

  /** Starts or restarts the upload stage, when the frames were sent. */
  uploading(): void {
    this.stage = "upload"; this.position = Number.POSITIVE_INFINITY;
    this.timer.set(this.limits.uploadMs, this.stalled);
  }

  /** A fragment acknowledgement arrived: the upload is progressing. */
  acknowledged(): void {
    if (this.stage === "upload") this.timer.set(this.limits.uploadMs, this.stalled);
  }

  /** @param position - Queue position; only a better one renews the deadline. */
  queued(position: number): void {
    if (this.stage === "started") return;
    const first = this.stage !== "queued";
    this.stage = "queued";
    if (first || position < this.position) this.timer.set(this.limits.queueMs, this.stalled);
    this.position = Math.min(this.position, position);
  }

  /** Execution began. */
  started(): void {
    this.stage = "started";
    this.timer.set(this.limits.executeMs, this.stalled);
  }

  /** @param ms - Delay the server suggested. @param resend - Resends the submission unchanged. */
  busy(ms: number, resend: () => void): void {
    this.stage = "backoff";
    this.timer.set(ms, resend);
  }

  /** The server answered; deadlines end. */
  answered(): void { this.timer.clear(); }

  /** The connection ended; the submission waits for the next welcome. */
  suspend(): void { this.timer.clear(); this.stage = "upload"; }
}

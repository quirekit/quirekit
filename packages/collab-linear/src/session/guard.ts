import type { LinearClient } from "../client/client";
import type { RecoveryBranch } from "../client/types";
import { Timer } from "../protocol/clock";
import type { ReadOnlyCause, ResolvedLimits, SessionClock, SessionEvents } from "./types";

/**
 * Decides when local edits must stop (R8, R14): too many or too large
 * unconfirmed changes, too long offline, revoked write permission, or a room
 * that refused the client. Stopping happens once; the unconfirmed work is
 * then kept as a recovery branch and never retried change by change.
 */
export class SessionGuard {
  private reason: ReadOnlyCause | null = null;
  private readonly offlineTimer: Timer;
  private measured = Number.NEGATIVE_INFINITY;

  /**
   * @param client - Protocol client.
   * @param clock - Timers.
   * @param limits - Client limits.
   * @param events - Host callbacks.
   */
  constructor(private readonly client: LinearClient, private readonly clock: SessionClock,
    private readonly limits: ResolvedLimits, private readonly events: SessionEvents) {
    this.offlineTimer = new Timer(clock);
  }

  /** @returns Why edits stopped, or null. */
  get cause(): ReadOnlyCause | null { return this.reason; }

  /** @returns Whether the session may still submit. */
  get writable(): boolean { return this.reason === null; }

  /** @returns Whether edits may continue after a capture; checks the backlog limits. */
  check(): boolean {
    if (this.reason !== null) return false;
    const pending = this.client.stats.pending;
    if (pending > this.limits.maxPending) { this.stopEditing("limit"); return false; }
    // Encoding the backlog costs more than one keystroke; once a second bounds the work.
    const now = this.clock.now();
    if (pending > 0 && now - this.measured >= 1_000) {
      this.measured = now;
      if (this.client.pendingBytes() > this.limits.maxPendingBytes) { this.stopEditing("limit"); return false; }
    }
    return true;
  }

  /** The connection ended: edits may stay offline only up to the limit. */
  offline(): void {
    if (!this.offlineTimer.armed && this.reason === null) this.offlineTimer.set(this.limits.offlineMs, () => this.stopEditing("limit"));
  }

  /** The session was welcomed again. */
  online(): void { this.offlineTimer.clear(); }

  /** @param cause - Why edits stop; the first cause wins. */
  stopEditing(cause: ReadOnlyCause): void {
    if (this.reason !== null) return;
    this.reason = cause;
    this.offlineTimer.clear();
    if (this.client.stats.pending > 0) this.keep(cause);
    this.events.readOnly?.(cause);
  }

  /** @param cause - Why the unconfirmed work is kept outside the room. */
  keep(cause: ReadOnlyCause): void {
    const branch: RecoveryBranch = { cause: cause === "forbidden" || cause === "drain" ? cause : "limit", doc: this.client.doc, changes: this.client.stats.pending };
    this.events.recover?.(branch);
  }

  /** The session ended. */
  stop(): void { this.offlineTimer.clear(); }
}

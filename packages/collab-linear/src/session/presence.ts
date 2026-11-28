import { Timer } from "../protocol/clock";
import type { SessionClock, SessionEvents } from "./types";

/** Display expiry of other members' carets (R15). */
export class PresenceExpiry {
  private readonly seen = new Map<string, number>();
  private readonly timer: Timer;

  /**
   * @param clock - Timers.
   * @param events - Receives expiries.
   * @param ttlMs - Time without an update after which a caret goes; 10 s by default.
   */
  constructor(private readonly clock: SessionClock, private readonly events: SessionEvents, private readonly ttlMs = 10_000) {
    this.timer = new Timer(clock);
  }

  /** @param client - Member that published a caret. */
  touch(client: string): void {
    this.seen.set(client, this.clock.now());
    if (!this.timer.armed) this.timer.set(this.ttlMs, () => this.sweep());
  }

  /** @param client - Member that left. */
  leave(client: string): void {
    if (this.seen.delete(client)) this.events.presence?.(client, null);
  }

  /** Forgets every caret, when the connection ends. */
  clear(): void {
    for (const client of [...this.seen.keys()]) this.leave(client);
    this.timer.clear();
  }

  /** Drops expired carets and waits for the next expiry. */
  private sweep(): void {
    const now = this.clock.now();
    for (const [client, at] of this.seen) if (now - at >= this.ttlMs) this.leave(client);
    const next = Math.min(...[...this.seen.values()].map((at) => at + this.ttlMs - now));
    if (Number.isFinite(next)) this.timer.set(Math.max(0, next), () => this.sweep());
  }
}

import type { Clock } from "./types";

/** The global timers. */
export const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout: (run, ms) => setTimeout(run, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>)
};

/** One cancellable timer on a session clock. */
export class Timer {
  private handle: unknown = null;

  /** @param clock - Clock. */
  constructor(private readonly clock: Clock) {}

  /** @returns Whether the timer is set. */
  get armed(): boolean { return this.handle !== null; }

  /** @param ms - Delay. @param run - Callback, replacing a pending one. */
  set(ms: number, run: () => void): void {
    this.clear();
    this.handle = this.clock.setTimeout(() => { this.handle = null; run(); }, ms);
  }

  /** Cancels the pending callback. */
  clear(): void {
    if (this.handle !== null) this.clock.clearTimeout(this.handle);
    this.handle = null;
  }
}

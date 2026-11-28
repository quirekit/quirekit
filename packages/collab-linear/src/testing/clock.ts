import type { Clock } from "../protocol/types";

/** A clock that only moves when a test advances it; timers run in time order. */
export class ManualClock implements Clock {
  private time = 0;
  private next = 0;
  private readonly timers = new Map<number, { readonly at: number; readonly order: number; readonly run: () => void }>();

  /** @returns Milliseconds since the start. */
  now(): number { return this.time; }

  /** @param run - Callback. @param ms - Delay. @returns Handle. */
  setTimeout(run: () => void, ms: number): unknown {
    const handle = this.next++;
    this.timers.set(handle, { at: this.time + Math.max(0, ms), order: handle, run });
    return handle;
  }

  /** @param handle - Handle. */
  clearTimeout(handle: unknown): void { this.timers.delete(handle as number); }

  /**
   * Moves time forward, running every timer due on the way and letting
   * promises settle after each one.
   *
   * @param ms - Milliseconds.
   * @returns Completion.
   */
  async advance(ms: number): Promise<void> {
    const end = this.time + ms;
    await settle();
    for (;;) {
      let due: [number, { at: number; order: number; run: () => void }] | undefined;
      for (const timer of this.timers) if (timer[1].at <= end && (due === undefined || timer[1].at < due[1].at || (timer[1].at === due[1].at && timer[1].order < due[1].order))) due = timer;
      if (due === undefined) break;
      this.timers.delete(due[0]);
      this.time = Math.max(this.time, due[1].at);
      due[1].run();
      await settle();
    }
    this.time = end;
  }
}

/** @returns Completion after pending promise callbacks ran. */
async function settle(): Promise<void> {
  for (let index = 0; index < 5; index++) await Promise.resolve();
}

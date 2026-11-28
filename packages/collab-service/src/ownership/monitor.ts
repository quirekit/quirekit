import type { RoomOwnership } from "./types";

/** One non-overlapping metadata probe with bounded waits and stale-result isolation. */
export class OwnerMonitor {
  private readonly interval: number;
  private readonly timeout: number;
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private cancel: (() => void) | undefined;
  private unsubscribe: (() => void) | undefined;
  private probing = false;
  private woken = false;

  /** @param options - Host metadata/driver contract. @param term - Captured canonical owner. @param lost - Room-owned terminal retirement callback. */
  constructor(private readonly options: RoomOwnership, private readonly term: number, private readonly lost: () => void) {
    this.interval = options.intervalMs ?? 5000; this.timeout = options.timeoutMs ?? 2000;
    if (!Number.isSafeInteger(term) || term < 1 || typeof options.readTerm !== "function"
      || [this.interval, this.timeout].some(value => !Number.isSafeInteger(value) || value < 1 || value > 2147483647)) {
      throw new Error("Invalid owner monitor policy");
    }
  }

  /** @returns Completion only after this room's first durable ownership check succeeds. */
  async start(): Promise<void> {
    if (!await this.check() || this.stopped) throw new Error("Document owner unavailable");
    this.unsubscribe = this.options.subscribe?.(() => this.wake());
    this.schedule();
  }

  /** Cancels local waits and host signal; late driver results cannot revive a stopped room. */
  stop(): void {
    this.stopped = true; clearTimeout(this.timer); this.timer = undefined; this.cancel?.();
    try { this.unsubscribe?.(); } catch { /* A wake source cannot retain the finite owner lifetime. */ }
    this.unsubscribe = undefined;
  }

  /** Coalesces lossy notifications without admitting overlapping durable probes. */
  private wake(): void {
    if (this.stopped) return;
    if (this.probing) { this.woken = true; return; }
    clearTimeout(this.timer); this.timer = undefined; void this.probe();
  }

  /** Schedules only after a successful completed check, so slow storage never creates a probe queue. */
  private schedule(): void {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = undefined; void this.probe(); }, this.woken ? 0 : this.interval);
    this.woken = false;
    // Node timers may let the process exit while only this probe is pending; browser timers are plain numbers.
    (this.timer as { unref?: () => void } | undefined)?.unref?.();
  }

  /** @returns Completion after either another finite probe is scheduled or the owner retires. */
  private async probe(): Promise<void> {
    if (this.probing) { this.woken = true; return; }
    this.probing = true;
    const valid = await this.check();
    this.probing = false;
    if (this.stopped) return;
    if (!valid) { this.stop(); try { this.lost(); } catch { /* Terminal observers do not own other rooms. */ } } else this.schedule();
  }

  /** @returns One bounded metadata outcome; private driver errors are never forwarded to clients. */
  private check(): Promise<boolean> {
    if (this.stopped) return Promise.resolve(false);
    return new Promise(resolve => {
      const controller = new AbortController(); let finished = false;
      /** @param valid - Whether a complete current-term reply arrived before the deadline. */
      const finish = (valid: boolean): void => {
        if (finished) return; finished = true; clearTimeout(timer); this.cancel = undefined;
        if (!valid) controller.abort(); resolve(valid);
      };
      const timer = setTimeout(() => finish(false), this.timeout);
      this.cancel = () => finish(false);
      // The driver is invoked asynchronously inside the owned lifetime; synchronous host
      // failures and delayed replies converge on the same single terminal cleanup path.
      void Promise.resolve().then(() => this.stopped ? NaN : this.options.readTerm(controller.signal))
        .then(term => finish(Number.isSafeInteger(term) && term === this.term), () => finish(false));
    });
  }
}

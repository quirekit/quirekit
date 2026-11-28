import { OwnerMonitor } from "../ownership/monitor";
import type { RoomRefusal, RoomRuntimeOptions, RoomRuntimeState } from "./types";

/**
 * Lifecycle shared by every room regardless of its synchronization unit: bounded
 * admission, one serial write lane, fencing retirement, observers and drain. The
 * unit's adapter owns the document, its versions and what a durable result means.
 */
export class RoomRuntime<E> {
  private pending = 0;
  private pendingBytes = 0;
  private stopped = false;
  private retired = false;
  private lane: Promise<void> = Promise.resolve();
  private readonly listeners = new Set<(event: E) => void>();
  private readonly failures = new Set<() => void>();
  private readonly monitor: OwnerMonitor | undefined;
  private readonly limits;

  /** @param options - Admission policy and optional owner monitor. @param term - Fencing term of the verified durable head. */
  constructor(options: RoomRuntimeOptions, term: number) {
    this.limits = { pending: options.maxPending ?? 32, pendingBytes: options.maxPendingBytes ?? 8 * 1024 * 1024 };
    if (Object.values(this.limits).some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error("Invalid room limits");
    if (options.ownership) {
      if (options.ownership.term !== term) throw new Error("Document owner unavailable");
      this.monitor = new OwnerMonitor(options.ownership, options.ownership.term, () => this.retire());
    }
  }

  /** @returns Completion after the first durable ownership check, when a monitor is configured. */
  async start(): Promise<void> { await this.monitor?.start(); }

  /** @returns Small admission facts. */
  get state(): RoomRuntimeState {
    return { pending: this.pending, pendingBytes: this.pendingBytes, stopped: this.stopped, retired: this.retired };
  }

  /**
   * Runs one request in the serial lane after bounded admission.
   * @param bytes - Serialized size of the captured request.
   * @param work - The adapter's durable write; it runs only after every earlier admitted request settled.
   * @param refuse - Builds the reply when the request does not run; `admitted` tells whether it waited in the lane first.
   * @returns The work's result or the refusal.
   */
  async admit<R>(bytes: number, work: () => Promise<R>, refuse: (reason: RoomRefusal, admitted: boolean) => R): Promise<R> {
    if (this.stopped || this.pending >= this.limits.pending || this.pendingBytes + bytes > this.limits.pendingBytes) {
      return refuse(this.retired ? "fenced" : "busy", false);
    }
    const previous = this.lane;
    let release!: () => void;
    this.lane = new Promise<void>(resolve => { release = resolve; });
    this.pending += 1; this.pendingBytes += bytes;
    try {
      await previous;
      if (this.retired) return refuse("fenced", true);
      return await work();
    } finally { this.pending -= 1; this.pendingBytes -= bytes; release(); }
  }

  /** @param listener - Canonical observer; failures cannot undo a durable save. @returns Subscription cleanup. */
  subscribe(listener: (event: E) => void): () => void {
    this.assertLive(); this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** @param listener - Terminal owner observer; isolated from other hosts. @returns Subscription cleanup. */
  subscribeFailure(listener: () => void): () => void {
    if (this.stopped) { listener(); return () => undefined; }
    this.failures.add(listener); return () => { this.failures.delete(listener); };
  }

  /** @param detached - Produces each observer's own copy of the event; a throwing observer is dropped. */
  publish(detached: () => E): void {
    if (this.stopped) return;
    for (const listener of this.listeners) {
      try { listener(detached()); } catch { this.listeners.delete(listener); }
    }
  }

  /** Stops a superseded incarnation once; captured uncertain work retains its exact identity for reconnect. */
  retire(): void {
    if (this.stopped) return;
    this.retired = true; const listeners = [...this.failures]; this.destroy();
    for (const listener of listeners) { try { listener(); } catch { /* One broken host cannot keep other old-owner connections alive. */ } }
  }

  /** @returns Completion of admitted writes without admitting more work. */
  drain(): Promise<void> { return this.lane; }

  /** Stops admission and observation; previously admitted writes may still persist safely. */
  destroy(): void { this.stopped = true; this.monitor?.stop(); this.listeners.clear(); this.failures.clear(); }

  /** Rejects reads and subscriptions after shutdown. */
  assertLive(): void { if (this.stopped) throw new Error("Room stopped"); }
}

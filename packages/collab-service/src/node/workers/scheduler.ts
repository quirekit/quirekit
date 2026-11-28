import type { WorkerLimits, WorkerRequest, WorkerTaskLane } from "./types";

/** Bounded per-document FIFO with round-robin admission across runnable document lanes. */
export class WorkerTaskScheduler<M extends string> {
  private readonly queues = new Map<string, WorkerTaskLane<M>>();
  private readonly running = new Map<string, boolean>();
  private pending = 0;
  private bytes = 0;
  private stopping = false;
  private readonly waiters = new Set<() => void>();

  /**
   * @param limits - Valid finite shard policy.
   * @param execute - One whole task and terminal response.
   * @param secondary - Whether a request belongs to the room's secondary lane, which has its own FIFO and budget.
   */
  constructor(private readonly limits: WorkerLimits, private readonly execute: (request: WorkerRequest<M>) => Promise<void>,
    private readonly secondary: (request: WorkerRequest<M>) => boolean) {}

  /** @param request - Captured complete request. @param bytes - Serialized request size. @returns Whether the lane admitted it without silent dropping. */
  admit(request: WorkerRequest<M>, bytes: number): boolean {
    if (this.stopping || this.pending >= this.limits.requests || bytes > this.limits.payloadBytes || this.bytes + bytes > this.limits.pendingBytes) return false;
    // The secondary lane keeps advancing while a document write awaits I/O; its own FIFO
    // keeps its order. Parent close waits for both captured lanes before releasing the room.
    const secondary = this.secondary(request);
    const key = JSON.stringify([request.roomId, secondary ? "secondary" : "document"]);
    const lane = this.queues.get(key) ?? { tasks: [], secondary };
    lane.tasks.push({ request, bytes }); this.queues.set(key, lane);
    this.pending += 1; this.bytes += bytes; this.pump(); return true;
  }

  /** @returns Completion of already captured work after disabling new admission. */
  drain(): Promise<void> {
    this.stopping = true;
    return this.pending === 0 ? Promise.resolve() : new Promise(resolve => this.waiters.add(resolve));
  }

  /** Starts one task per document, rotating the lane to preserve fair progress across async I/O. */
  private pump(): void {
    for (const [key, lane] of this.queues) {
      // Separate finite budgets keep the secondary lane moving even when every document slot
      // awaits I/O. Synchronous CPU work still blocks its own worker and cannot be preempted.
      const running = [...this.running.values()].filter(value => value === lane.secondary).length;
      if (running >= this.limits.concurrency || this.running.has(key) || !lane.tasks.length) continue;
      const task = lane.tasks.shift()!; this.queues.delete(key); if (lane.tasks.length) this.queues.set(key, lane); this.running.set(key, lane.secondary);
      void this.execute(task.request).finally(() => {
        this.pending -= 1; this.bytes -= task.bytes; this.running.delete(key);
        if (this.pending === 0) { for (const resolve of this.waiters) resolve(); this.waiters.clear(); }
        this.pump();
      });
    }
  }
}

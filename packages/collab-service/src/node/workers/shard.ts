import { Worker } from "node:worker_threads";
import { AsyncResource } from "node:async_hooks";
import { canonical } from "../../json/canonical";
import { workerBytes } from "./limits";
import type { WorkerBootstrap, WorkerCall, WorkerEvent, WorkerLimits, WorkerRequest, WorkerResponse, WorkerRoomObserver, WorkerShardOptions } from "./types";

/** One bounded IPC lane; timeout retires the whole owner instead of hiding unfinished execution. */
export class WorkerShard<M extends string, E extends WorkerEvent = WorkerEvent> {
  private readonly worker: Worker;
  private readonly calls = new Map<number, WorkerCall>();
  private readonly observers = new Map<string, WorkerRoomObserver<E>>();
  private counter = 0;
  private bytes = 0;
  private dead = false;
  private closingLane: Promise<void> = Promise.resolve();
  private reserved = false;
  private readonly capacity = new Set<() => void>();
  termination: Promise<number> = Promise.resolve(0);

  /**
   * @param options - Trusted compiled host entry and engine limits.
   * @param limits - Valid finite IPC policy.
   * @param retired - Owner invalidation callback.
   * @param extra - Additional structured-clone bootstrap fields for the synchronization unit.
   */
  constructor(options: WorkerShardOptions, private readonly limits: WorkerLimits, private readonly retired: () => void, extra: object = {}) {
    const bootstrap: WorkerBootstrap = { ...extra, format: 1, host: options.data, limits };
    this.worker = new Worker(options.entry, { workerData: bootstrap, stdout: true, stderr: true,
      resourceLimits: { maxOldGenerationSizeMb: 256, ...options.resourceLimits } });
    // Host modules may write diagnostics containing sensitive configuration. Do not forward or
    // retain stdout/stderr by default, and always consume them so pipes cannot block shutdown.
    this.worker.stdout.resume(); this.worker.stderr.resume();
    this.worker.on("message", value => this.receive(value));
    this.worker.on("error", () => this.stop(true)); this.worker.on("exit", () => this.stop(true));
  }

  /** @returns Whether this incarnation has been permanently retired. */
  get stopped(): boolean { return this.dead; }
  /** @returns Outstanding RPC count. */
  get pending(): number { return this.calls.size; }
  /** @returns Counted bytes still awaiting a terminal outcome. */
  get pendingBytes(): number { return this.bytes; }

  /** @param roomId - Exact incarnation. @returns Conservative pending read/write/control count for safe eviction. */
  roomPending(roomId: string): number { return [...this.calls.values()].filter(call => call.roomId === roomId).length; }

  /** @param roomId - Exact incarnation. @returns Captured pending input bytes for this room. */
  roomBytes(roomId: string): number { return [...this.calls.values()].filter(call => call.roomId === roomId).reduce((sum, call) => sum + call.bytes, 0); }

  /** @param id - Exact room incarnation. @param observer - Small fact/listener sink. @returns Subscription removal. */
  observe(id: string, observer: WorkerRoomObserver<E>): () => void { this.observers.set(id, observer); return () => { this.observers.delete(id); }; }

  /** @param roomId - Room incarnation. @param method - Supported complete operation. @param args - Captured JSON-safe values. @returns Correlated terminal result without evaluating codecs in the parent. */
  call<T>(roomId: string, method: WorkerRequest<M>["method"], args: unknown[] = []): Promise<T> {
    if (this.dead) return Promise.reject(new Error("Worker unavailable"));
    if (!Number.isSafeInteger(this.counter + 1)) { this.stop(true); return Promise.reject(new Error("Worker ID exhausted")); }
    let request: WorkerRequest<M>, bytes: number;
    try {
      request = JSON.parse(canonical({ format: 1, id: ++this.counter, roomId, method, args })) as WorkerRequest<M>;
      bytes = workerBytes(request);
    } catch { return Promise.reject(new Error("Worker JSON admission unavailable")); }
    if ((this.reserved && method !== "close" && method !== "shutdown") || this.calls.size >= this.limits.requests || bytes > this.limits.payloadBytes || this.bytes + bytes > this.limits.pendingBytes) return Promise.reject(new Error("Worker admission unavailable"));
    return new Promise<T>((resolve, reject) => {
      const resource = new AsyncResource("QuireKitCollabWorkerCall", { requireManualDestroy: true });
      const timer = setTimeout(() => this.stop(true), this.limits.timeout);
      this.calls.set(request.id, { roomId, bytes, resource, timer, resolve: value => resolve(value as T), reject }); this.bytes += bytes;
      try { this.worker.postMessage(request); } catch { this.stop(true); }
    });
  }

  /** @param id - Closing room incarnation. @returns Bounded FIFO administrative release, never silently leaking a refused close. */
  releaseRoom(id: string): Promise<void> {
    const timer = setTimeout(() => this.stop(true), this.limits.timeout);
    const release = this.closingLane.then(async () => {
      if (this.dead) return;
      const bytes = workerBytes({ format: 1, id: Number.MAX_SAFE_INTEGER, roomId: id, method: "close", args: [] });
      await this.waitCapacity(bytes, id);
      try { if (!this.dead) await this.call(id, "close"); } finally { this.reserved = false; }
    }).catch(() => this.stop(true)).finally(() => { clearTimeout(timer); });
    this.closingLane = release; return release;
  }

  /** @returns Whether the worker acknowledged all captured tasks and host cleanup before termination. */
  async shutdown(): Promise<boolean> {
    if (this.dead) { await this.termination; return false; }
    let drained = false;
    const timer = setTimeout(() => this.stop(true), this.limits.timeout);
    try {
      await this.closingLane;
      await this.waitCapacity(workerBytes({ format: 1, id: Number.MAX_SAFE_INTEGER, roomId: "", method: "shutdown", args: [] }));
      await this.call("", "shutdown"); drained = true;
    }
    catch { /* Unknown outcomes are retained as exact attempts; never reported as drained. */ }
    finally { clearTimeout(timer); this.stop(!drained); await this.termination; }
    return drained;
  }

  /** @returns Native termination completion after rejecting every waiter as an unknown outcome. */
  terminate(): Promise<number> { this.stop(true); return this.termination; }

  /** @param failure - Whether retirement is abnormal rather than acknowledged shutdown. */
  private stop(failure: boolean): void {
    if (this.dead) return; this.dead = true; this.termination = this.worker.terminate();
    for (const [id] of this.calls) this.settle(id, undefined, new Error("Worker unavailable; retry the same exact attempt"));
    for (const wake of this.capacity) wake(); this.capacity.clear();
    for (const observer of this.observers.values()) observer.fail(); this.observers.clear();
    if (failure) this.retired();
  }

  /** @param value - Internal worker result/event. */
  private receive(value: unknown): void {
    if (this.dead) return;
    try {
      const message = value as WorkerResponse | E;
      if (!message || message.format !== 1 || workerBytes(message) > this.limits.resultBytes) throw new Error("Invalid worker envelope");
      if (message.kind === "event") {
        this.observers.get(message.roomId)?.event(message); return;
      }
      if (message.kind !== "response" || !this.calls.has(message.id)) throw new Error("Invalid worker correlation");
      this.settle(message.id, message.payload, message.error ? new Error(message.error) : undefined);
    } catch { this.stop(true); }
  }

  /** @param id - Exact outstanding correlation. @param value - Terminal value. @param error - Explicit failure when present. */
  private settle(id: number, value: unknown, error?: Error): void {
    const call = this.calls.get(id); if (!call) return;
    this.calls.delete(id); this.bytes -= call.bytes; clearTimeout(call.timer);
    for (const wake of this.capacity) wake();
    try { call.resource.runInAsyncScope(error ? call.reject : call.resolve, undefined, error ?? value); }
    finally { call.resource.emitDestroy(); }
  }

  /** @param bytes - Maximum control envelope size. @param roomId - Closing incarnation whose captured calls must first finish. @returns One reserved control slot after captured work/admission yields. */
  private waitCapacity(bytes: number, roomId?: string): Promise<void> {
    return new Promise(resolve => {
      /** Reserves available capacity before Promise continuations can admit fresh ordinary work. */
      const wake = (): void => {
        if (this.dead || (!this.reserved && this.calls.size < this.limits.requests && this.bytes + bytes <= this.limits.pendingBytes
          && (roomId === undefined || this.roomPending(roomId) === 0))) {
          this.capacity.delete(wake); this.reserved = !this.dead; resolve();
        }
      };
      this.capacity.add(wake); wake();
    });
  }
}

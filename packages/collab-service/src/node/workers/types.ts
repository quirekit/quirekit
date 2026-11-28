import type { AsyncResource } from "node:async_hooks";
import type { ResourceLimits } from "node:worker_threads";
import type { WorkerShard } from "./shard";

/** Fixed validated worker budgets, independent of socket admission. */
export interface WorkerLimits {
  /** Outstanding calls per shard. */
  readonly requests: number;
  /** Total captured input bytes. */
  readonly pendingBytes: number;
  /** One captured request byte cap. */
  readonly payloadBytes: number;
  /** One response/event byte cap. */
  readonly resultBytes: number;
  /** Total RPC deadline. */
  readonly timeout: number;
  /** Simultaneously awaiting document tasks. */
  readonly concurrency: number;
  /** Maximum rooms per pool/shard. */
  readonly rooms: number;
}

/** Host pool policy the service core validates. */
export interface WorkerPoolLimitOptions {
  /** Fixed shard count, default 2; maximum 32. */
  readonly size?: number;
  /** Maximum active/opening document owners in this pool; default 100. */
  readonly maxRooms?: number;
  /** Maximum outstanding RPCs per shard including executing calls; default 64. */
  readonly maxRequests?: number;
  /** Maximum total outstanding request bytes per shard; default 8 MiB. */
  readonly maxPendingBytes?: number;
  /** Maximum one request's canonical JSON bytes; default 2 MiB. */
  readonly maxPayloadBytes?: number;
  /** Maximum one response/event's canonical JSON bytes; default 32 MiB. */
  readonly maxResultBytes?: number;
  /** Total admitted RPC deadline including queue/startup/execute; default 15000ms. */
  readonly timeoutMs?: number;
  /** Maximum asynchronous tasks per shard and lane kind; default 4. */
  readonly concurrency?: number;
}

/** Trusted worker entry and its structured-clone bootstrap extras. */
export interface WorkerShardOptions extends WorkerPoolLimitOptions {
  /** Trusted compiled ESM entry, constructing the complete model/codec/policy inside each worker. */
  readonly entry: URL;
  /** Structured-cloneable host configuration; never a schema/validator closure. */
  readonly data?: unknown;
  /** Worker V8 heap/stack limits; not a complete native-memory budget or security sandbox. */
  readonly resourceLimits?: ResourceLimits;
}

/** Node structured-clone bootstrap; host functions/classes stay in its module. */
export interface WorkerBootstrap {
  /** Explicit internal IPC format, unrelated to document schema. */
  readonly format: 1;
  /** Caller-owned structured-cloneable configuration. */
  readonly host: unknown;
  /** Finite request and output policy. */
  readonly limits: WorkerLimits;
}

/** One host RPC, captured before worker dispatch. */
export interface WorkerRequest<M extends string = string> {
  /** IPC version. */
  readonly format: 1;
  /** Shard-local nonreused safe integer. */
  readonly id: number;
  /** Room incarnation, never reused for a reopened document; empty for shard control. */
  readonly roomId: string;
  /** Dispatch operation; `close` and `shutdown` are the core's control methods. */
  readonly method: M | "close" | "shutdown";
  /** JSON-safe captured arguments. */
  readonly args: unknown[];
}

/** RPC terminal value or operation failure; a failure never claims durable save. */
export interface WorkerResponse {
  /** IPC version. */
  readonly format: 1;
  /** Terminal message discriminator. */
  readonly kind: "response";
  /** Correlation with one outstanding call. */
  readonly id: number;
  /** Detached result, absent for failures. */
  readonly payload?: unknown;
  /** Stable operation error, without driver secrets or stack traces. */
  readonly error?: string;
}

/** Owner event for one room incarnation, emitted before its successful RPC reply. */
export interface WorkerEvent {
  /** IPC version. */
  readonly format: 1;
  /** Event discriminator. */
  readonly kind: "event";
  /** Exact live room incarnation. */
  readonly roomId: string;
}

/** One counted RPC waiter, released exactly once on reply, failure or timeout. */
export interface WorkerCall {
  /** Captured input bytes, including the envelope. */
  readonly bytes: number;
  /** Owning room incarnation. */
  readonly roomId: string;
  /** Diagnostic async context for this task/result. */
  readonly resource: AsyncResource;
  /** Finite total queue/execute deadline. */
  readonly timer: ReturnType<typeof setTimeout>;
  /** @param value - Complete detached terminal result. */
  readonly resolve: (value: unknown) => void;
  /** @param error - Explicit unavailable/admission/operation failure. */
  readonly reject: (error: Error) => void;
}

/** Parent-side listener for one room incarnation. */
export interface WorkerRoomObserver<E extends WorkerEvent> {
  /** @param event - The incarnation's event. */
  event(event: E): void;
  /** Stops this old incarnation and closes its interested network hosts. */
  fail(): void;
}

/** One admitted immutable IPC task. */
export interface WorkerTask<M extends string> {
  /** Captured complete host request. */
  readonly request: WorkerRequest<M>;
  /** Counted serialized request bytes. */
  readonly bytes: number;
}

/** One FIFO; the secondary lane kind has its own concurrency so storage waits cannot starve it. */
export interface WorkerTaskLane<M extends string> {
  /** Captured per-room tasks of one kind. */
  readonly tasks: WorkerTask<M>[];
  /** Whether this lane consumes the secondary rather than the primary concurrency budget. */
  readonly secondary: boolean;
}

/** Parent-side room the pool tracks for reuse, drain and failure. */
export interface PooledRoom {
  /** Admission facts. */
  readonly state: { readonly stopped: boolean };
  /** @returns Completion of admitted work. */
  drain(): Promise<void>;
  /** Stops new admission and releases the worker room. */
  destroy(): void;
  /** Marks the incarnation failed. */
  fail(): void;
}

/** Process-local quantities without credentials or document bodies. */
export interface WorkerPoolMetrics {
  /** Live shards; terminated incarnations are excluded. */
  readonly workers: number;
  /** Current live/opening document owners. */
  readonly rooms: number;
  /** Outstanding executing/queued RPCs. */
  readonly pending: number;
  /** Captured input bytes still awaiting settlement. */
  readonly pendingBytes: number;
  /** Retired worker incarnations due to exit/timeout/protocol failure. */
  readonly retiredWorkers: number;
}

/** Shutdown outcome distinguishes a completed drain from forced/ambiguous termination. */
export interface WorkerCloseReport {
  /** Number of shards that acknowledged resource shutdown. */
  readonly drained: number;
  /** Number requiring termination without a shutdown acknowledgement. */
  readonly forced: number;
}

/** The synchronization unit's worker-side room service. */
export interface WorkerEndpointOptions<M extends string, B extends WorkerBootstrap> {
  /** Room methods the parent may call besides `close` and `shutdown`. */
  readonly methods: readonly M[];
  /** @param request - Admitted request. @returns Whether it runs in the room's secondary lane. */
  readonly secondary: (request: WorkerRequest<M>) => boolean;
  /**
   * @param bootstrap - Validated structured-clone bootstrap.
   * @param post - Sends a bounded response or event to the parent.
   * @returns Room dispatch and final cleanup.
   */
  readonly create: (bootstrap: B, post: (value: WorkerResponse | WorkerEvent) => void) => {
    /** @param request - One admitted request, `close` included. @returns Detached result. */
    dispatch(request: WorkerRequest<M>): Promise<unknown>;
    /** @returns Completion after host resources are released. */
    shutdown(): Promise<void>;
  };
  /** @param error - Dispatch failure. @returns Stable message without driver secrets. */
  readonly failure: (error: unknown) => string;
}

/** Opens one room incarnation inside a shard and wraps it for the parent. */
export type WorkerRoomOpener<M extends string, E extends WorkerEvent, H, R extends PooledRoom> =
  (shard: WorkerShard<M, E>, roomId: string, documentId: string, closed: () => void) => Promise<{ readonly room: R; readonly hosted: H }>;

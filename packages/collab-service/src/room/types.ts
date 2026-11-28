import type { RoomOwnership } from "../ownership/types";

/** Bounded admission policy shared by every synchronization unit's room. */
export interface RoomRuntimeOptions {
  /** Maximum admitted requests, including the executing one; default 32. */
  readonly maxPending?: number;
  /** Maximum total serialized bytes of admitted requests; default 8 MiB. */
  readonly maxPendingBytes?: number;
  /** Optional bounded durable term monitor; the host retains election, routing and driver ownership. */
  readonly ownership?: RoomOwnership;
}

/** Why the runtime did not run a request: the room is full or stopped, or its owner was fenced. */
export type RoomRefusal = "busy" | "fenced";

/** Small admission facts without any document content. */
export interface RoomRuntimeState {
  /** Admitted requests not yet completed. */
  readonly pending: number;
  /** Serialized bytes of admitted requests. */
  readonly pendingBytes: number;
  /** Whether new calls have been disabled. */
  readonly stopped: boolean;
  /** Whether the owner was superseded. */
  readonly retired: boolean;
}

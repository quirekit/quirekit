import type { WorkbookSocketMessage } from "../wire/types";

/** One response matched to its local WebSocket generation and request. */
export type WorkbookSocketResponse = Exclude<WorkbookSocketMessage, { kind: "wake" | "presence" | "error" }>;

/** In-flight request erased as soon as a response, timeout or disconnection is observed. */
export interface WorkbookSocketPending {
  /** @param response - Exact result of the request. */
  readonly resolve: (response: WorkbookSocketResponse) => void;
  /** @param error - Failure or uncertain transport outcome. */
  readonly reject: (error: Error) => void;
  /** Local queue deadline. */
  readonly timeout: ReturnType<typeof setTimeout>;
}

/** Authentication and RPC state for one WebSocket incarnation. */
export interface WorkbookSocketBinding {
  /** Browser WebSocket to the authenticated room. */
  readonly socket: WebSocket;
  /** In-flight requests admitted on this socket, never across a reconnect. */
  readonly pending: Map<string, WorkbookSocketPending>;
  /** Authentication or its error for callers queued on the same connection. */
  readonly ready: Promise<void>;
  /** Has final ready response reached this incarnation. */
  authenticated: boolean;
  /** Whether this connection can advertise and receive positions. */
  presence: boolean;
  /** Whether the peer provides a separate durable activity query. */
  activity: boolean;
  /** Whether the authenticated authority offers private staged commands. */
  stages: boolean;
  /** Whether this connection can check a saved operation without submitting it again. */
  receipts: boolean;
}

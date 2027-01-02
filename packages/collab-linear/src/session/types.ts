import type { Node } from "@quirekit/pm-model";
import type { RecoveryBranch } from "../client/types";
import type { LinearClient } from "../client/client";
import type { SharedPosition } from "../client/types";
import type { ClientMessage, Clock, Compatibility } from "../protocol/types";
import type { SessionGuard } from "./guard";
import type { Inflight } from "./inflight";
import type { SessionLink } from "./link";
import type { PullTracker } from "./pulls";

/** One open connection to a room; frames are JSON text, at most one fragment layer frame each. */
export interface SessionConnection {
  /** @param frame - Frame to send. */
  send(frame: string): void;
  /** Closes the connection; no handler runs afterwards. */
  close(): void;
}

/** Callbacks a transport calls for one connection. */
export interface SessionHandlers {
  /** The connection is ready to send. */
  opened(): void;
  /** @param frame - Received frame. */
  frame(frame: string): void;
  /** @param reason - Why the connection ended. */
  closed(reason: string): void;
}

/** Opens connections to the room's service. */
export interface SessionTransport {
  /** @param handlers - Connection callbacks. @returns The new connection. */
  open(handlers: SessionHandlers): SessionConnection;
}

/** Timers of a session. */
export type SessionClock = Clock;

/** Client limits and deadlines of a session; each default is the proposal's value. */
export interface SessionLimits {
  /** Heartbeat interval; default 5 s. */
  readonly pingMs?: number | undefined;
  /** Silence after which the connection counts as lost (R5); default 15 s. */
  readonly livenessMs?: number | undefined;
  /** Upload stage deadline, renewed by fragment acknowledgements (R5); default 10 s. */
  readonly uploadMs?: number | undefined;
  /** Queue stage deadline, renewed when the position moves (R5); default 30 s. */
  readonly queueMs?: number | undefined;
  /** Execution stage deadline from `started` (R5); default 30 s. */
  readonly executeMs?: number | undefined;
  /** Pull deadline (R4); default 10 s. */
  readonly pullMs?: number | undefined;
  /** Failed pulls in a row before reconnecting (R4); default 3. */
  readonly pullAttempts?: number | undefined;
  /** Entries cached while a pull is out (R4); default 1,000. */
  readonly cacheEntries?: number | undefined;
  /** Bytes cached while a pull is out (R4); default 8 MB. */
  readonly cacheBytes?: number | undefined;
  /** Unconfirmed changes after which the editor goes read-only (R8); default 2,000. */
  readonly maxPending?: number | undefined;
  /** Unconfirmed bytes after which the editor goes read-only (R8); default 16 MB. */
  readonly maxPendingBytes?: number | undefined;
  /** Offline time after which the editor goes read-only (R8); default 5 min. */
  readonly offlineMs?: number | undefined;
  /** Changes per submission (R9); default 64. */
  readonly submitChanges?: number | undefined;
  /** Bytes per submission (R9); default 1 MB. */
  readonly submitBytes?: number | undefined;
  /** Bytes of one change, above which it is undone locally (R17); default 4 MB. */
  readonly changeBytes?: number | undefined;
  /** Largest frame (R17); default 1 MB. */
  readonly frameBytes?: number | undefined;
  /** First reconnect delay, doubled up to `reconnectMaxMs`; default 250 ms. */
  readonly reconnectMs?: number | undefined;
  /** Longest reconnect delay; default 5 s. */
  readonly reconnectMaxMs?: number | undefined;
}

/** Session limits with every default filled in. */
export type ResolvedLimits = { readonly [K in keyof SessionLimits]-?: number };

/** Why the session stopped taking local edits. */
export type ReadOnlyCause = "forbidden" | "limit" | "drain" | "incompatible" | "expired" | "stopped";

/** What the session tells its host. */
export interface SessionEvents {
  /** @param reason - Reason code of a rejected own change; the host must show it (proposal 7). */
  rejected?(reason: string): void;
  /**
   * The editor reset to the room's document.
   *
   * @param cause - Why the last connection closed, such as `version-restored` or `generation`, when known.
   */
  reset?(cause?: string): void;
  /** @param cause - Why the editor must stop taking edits; the host makes it read-only and offers a reload. */
  readOnly?(cause: ReadOnlyCause): void;
  /** @param deadline - Epoch milliseconds by which the server closes; the host makes the editor read-only. */
  draining?(deadline: number): void;
  /** Every unconfirmed change was sent and confirmed during a drain, or the drain ended; the host reloads. */
  reload?(): void;
  /** @param branch - Local work kept for recovery outside the client's own branches: revocation, limits, drain. */
  recover?(branch: RecoveryBranch): void;
  /** @param online - Whether the session is connected and welcomed. */
  status?(online: boolean): void;
  /**
   * Reports another member's caret.
   *
   * @param client - The member's client id.
   * @param presence - Its caret against a room version; null when it left or expired.
   */
  presence?(client: string, presence: RemotePresence | null): void;
}

/**
 * Another member's caret and selection against a room version (6.5). The
 * host carries them to its current document with `LinearClient.resolvePosition`
 * whenever it redraws, since local and remote changes keep moving them.
 */
export interface RemotePresence {
  /** Actor id from the server's authentication, the same in every window of one account; absent from older servers. */
  readonly userId?: string | undefined;
  /** Display name the server filled from the member's actor. */
  readonly name: string;
  /** Selection anchor. */
  readonly anchor: SharedPosition;
  /** Selection head. */
  readonly head: SharedPosition;
  /** Selected ranges when the selection is not one text range, such as table cells. */
  readonly ranges?: readonly { readonly from: SharedPosition; readonly to: SharedPosition }[] | undefined;
}

/** Session configuration. */
export interface SessionOptions {
  /** Opens connections. */
  readonly transport: SessionTransport;
  /** Compatibility list sent in the hello. */
  readonly compat: Compatibility;
  /** @returns Host authentication token for a new connection. */
  readonly token: () => string;
  /** Parses the room's document JSON in the editor's schema. */
  readonly parse: (doc: unknown) => Node;
  /** Timers; default the global ones. */
  readonly clock?: SessionClock | undefined;
  /** Limits and deadlines. */
  readonly limits?: SessionLimits | undefined;
  /** Host callbacks. */
  readonly events?: SessionEvents | undefined;
  /** @returns A new request or attempt id; uuid v4 by default. */
  readonly id?: (() => string) | undefined;
}

/** What the link reports to the session. */
export interface LinkHandlers {
  /** A new connection is ready; the session sends its hello. */
  opened(): void;
  /** @param message - A complete message. */
  message(message: unknown): void;
  /** @param id - Fragmented message whose piece the other side acknowledged. */
  acked(id: string): void;
  /** Heartbeat tick while connected; the session sends a ping. */
  heartbeat(): void;
  /** @param reason - Why the connection ended; the link reconnects unless stopped. */
  closed(reason: string): void;
}

/** Where the in-flight submission is (R5). */
export type InflightStage = "upload" | "queued" | "started" | "backoff";

/** A client message before the session adds the generation. */
export type OutgoingMessage = ClientMessage extends infer M ? M extends unknown ? Omit<M, "generation"> : never : never;

/** Protocol state shared by the session and its confirmation and submission steps. */
export interface SessionCore {
  /** Protocol client. */
  readonly client: LinearClient;
  /** Session configuration. */
  readonly options: SessionOptions;
  /** Timers. */
  readonly clock: SessionClock;
  /** Limits. */
  readonly limits: ResolvedLimits;
  /** Host callbacks. */
  readonly events: SessionEvents;
  /** Connection. */
  readonly link: SessionLink;
  /** Outstanding pull and cache. */
  readonly pulls: PullTracker;
  /** Read-only decisions. */
  readonly guard: SessionGuard;
  /** Creates request and attempt ids. */
  readonly newId: () => string;
  /** Generation the session follows. */
  generation: string | null;
  /** Chain hash at the client's version; null before the first welcome. */
  hash: string | null;
  /** Whether the current connection was welcomed. */
  welcomed: boolean;
  /** The in-flight submission. */
  inflight: Inflight | null;
  /** Id of the in-flight submission's fragmented upload. */
  upload: string | null;
  /** Version the client reaches before it submits again (R1). */
  watermark: number;
  /** Whether the next snapshot is the first join rather than a reset. */
  freshJoin: boolean;
  /** Whether a drain is under way. */
  draining: boolean;
  /** Reason the last connection closed with. */
  closeReason: string | null;
  /** Flushes on the next tick. */
  schedule(): void;
  /** Sends a hello on the current connection. */
  sendHello(): void;
  /** The drain finished; the host reloads. */
  drained(): void;
  /** @param message - Message to send with the current generation. */
  send(message: OutgoingMessage): void;
}

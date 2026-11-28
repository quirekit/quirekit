import type { IncomingMessage } from "node:http";
import type { AdmissionMetrics, AdmissionOptions } from "../../admission/types";

/** Finite per-connection budgets. */
export interface ConnectionLimits {
  /** Maximum concurrent requests per socket; default 8. */
  readonly maxRequests?: number;
  /** Maximum queued/WS-buffered outgoing bytes per socket; default 8 MiB. */
  readonly maxBufferedBytes?: number;
  /** Maximum messages received per second per socket; default 100. */
  readonly maxMessagesPerSecond?: number;
  /** Initial authentication timeout; default 10000 milliseconds. */
  readonly handshakeTimeoutMs?: number;
  /** Maximum time waiting for each current permission hook; default 5000ms. External hook I/O must also honor its AbortSignal. */
  readonly permissionTimeoutMs?: number;
}

/** Upgrade routing and finite gateway budgets; authentication belongs to the synchronization unit's connection. */
export interface GatewayOptions extends ConnectionLimits {
  /** Exact upgrade route; default /collaboration. */
  readonly path?: string;
  /** @param origin - Browser Origin header, absent for native clients. @param request - Upgrade request. @returns Whether the host accepts this origin. */
  readonly acceptOrigin: (origin: string | undefined, request: IncomingMessage) => boolean;
  /** Maximum accepted/unauthenticated sockets; default 1000. */
  readonly maxConnections?: number;
  /** Maximum sockets pinned to one document; default 64. */
  readonly maxConnectionsPerRoom?: number;
  /** Maximum input message bytes; default 2 MiB. */
  readonly maxPayloadBytes?: number;
  /** Optional shared per-tenant/actor quotas across this gateway's sockets. */
  readonly admission?: AdmissionOptions;
}

/** Small gateway facts; control ping/pong frames are excluded from message counts. */
export interface GatewayMetrics {
  /** Current sockets including authenticating clients. */
  activeConnections: number;
  /** Sockets accepted during this host lifetime. */
  openedConnections: number;
  /** Parsed/incoming application frames. */
  receivedMessages: number;
  /** Successfully sent application frames. */
  sentMessages: number;
  /** Outgoing application bytes. */
  sentBytes: number;
  /** Connections stopped by an explicit resource budget. */
  limitedConnections: number;
  /** Optional authenticated quota quantities when enabled by the host. */
  readonly admission?: AdmissionMetrics;
}

/** What the gateway needs from a connection. */
export interface GatewayPeer {
  /** @param now - Sweep time; checks native liveness. */
  tick(now: number): void;
  /** Stops the transport. */
  close(): void;
}

/** Gateway services handed to each new connection. */
export interface PeerContext {
  /** Gateway-owned counters. */
  readonly metrics: GatewayMetrics;
  /** @param documentId - Room the connection wants to join. @returns Whether the per-room connection budget admits it. */
  readonly join: (documentId: string) => boolean;
  /** @param documentId - Joined room, if any. Called once when the connection is gone. */
  readonly left: (documentId?: string) => void;
}

/** The room registry as the gateway uses it. */
export interface GatewayRegistry<L extends { release(): void }> {
  /** @param documentId - Namespace. @returns Pinned lease. */
  acquire(documentId: string): Promise<L>;
  /** Expires leases and evicts idle rooms. */
  sweep(): void;
  /** @returns Completion after admitted writes drain. */
  destroy(): Promise<void>;
}

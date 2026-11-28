import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import type { WorkerCloseReport } from "../workers/types";

/** The gateway as the service lifecycle uses it. */
export interface ServiceGateway<M> {
  /** Whether new connections are admitted. */
  readonly accepting: boolean;
  /** Gateway counters. */
  readonly metrics: M;
  /** @param request - Upgrade. @param socket - Raw stream. @param head - Upgrade remainder. @returns Whether the gateway owns the path. */
  handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): boolean;
  /** Stops new admission. */
  stopAdmission(): void;
  /** @returns Completion after sockets close and admitted writes drain. */
  close(): Promise<void>;
}

/** The worker pool as the service lifecycle uses it. */
export interface ServiceWorkers<M> {
  /** Pool counters. */
  readonly metrics: M;
  /** @returns Orderly shutdown report. */
  close(): Promise<WorkerCloseReport>;
  /** @returns Forced shutdown report. */
  abort(): Promise<WorkerCloseReport>;
}

/** Small service quantities without model/configuration serialization. */
export interface NodeServiceMetrics<G, W> {
  /** New connection admission, separate from host database/TLS readiness. */
  readonly accepting: boolean;
  /** Gateway counters. */
  readonly gateway: G;
  /** Worker counters. */
  readonly workers: W;
}

/** Honest drain result; forced workers may have durable but unacknowledged exact attempts. */
export interface NodeCloseReport extends WorkerCloseReport {
  /** Whether the configured orderly allowance expired and forced termination was initiated. */
  readonly deadlineExceeded: boolean;
}

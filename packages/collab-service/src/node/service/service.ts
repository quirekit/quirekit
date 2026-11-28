import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import type { NodeCloseReport, NodeServiceMetrics, ServiceGateway, ServiceWorkers } from "./types";

/** Composed finite gateway/worker lifecycle; the host still supplies TLS, database and verified deployment addresses. */
export class NodeService<GM, WM, G extends ServiceGateway<GM>, W extends ServiceWorkers<WM>> {
  readonly workers: W;
  readonly gateway: G;
  private readonly timeout: number;
  private closing: Promise<NodeCloseReport> | undefined;

  /**
   * @param shutdownTimeoutMs - Total orderly shutdown allowance before forced worker termination; default 15000ms.
   * @param workers - Pool whose shutdown this service owns.
   * @param gateway - Builds the gateway over the pool; the pool is aborted if this throws.
   */
  constructor(shutdownTimeoutMs: number | undefined, workers: W, gateway: (workers: W) => G) {
    this.timeout = shutdownTimeoutMs ?? 15000;
    if (!Number.isSafeInteger(this.timeout) || this.timeout < 1 || this.timeout > 2147483647) throw new Error("Invalid service shutdown deadline");
    this.workers = workers;
    try { this.gateway = gateway(workers); }
    catch (error) { void this.workers.abort().catch(() => undefined); throw error; }
  }

  /** @returns Current admission and finite socket/worker metrics. */
  get metrics(): NodeServiceMetrics<GM, WM> { return { accepting: this.gateway.accepting, gateway: this.gateway.metrics, workers: this.workers.metrics }; }

  /** @param request - Host Node HTTP(S) upgrade. @param socket - Raw stream. @param head - Upgrade remainder. @returns Whether this collaboration service owns the path. */
  handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): boolean { return this.gateway.handleUpgrade(request, socket, head); }

  /** Marks readiness/admission stopped before the deployment removes this ingress; existing captured writes remain owned. */
  stopAdmission(): void { this.gateway.stopAdmission(); }

  /** @returns Shared completion after exact room drains/releases or reported forced worker termination. */
  close(): Promise<NodeCloseReport> {
    if (this.closing) return this.closing;
    this.stopAdmission(); let deadlineExceeded = false;
    const timer = setTimeout(() => { deadlineExceeded = true; void this.workers.abort().catch(() => undefined); }, this.timeout);
    // Stop new network work first, settle every captured room call, then release leases in
    // each canonical worker before acknowledging driver closure. The total allowance owns
    // forced retirement; a committed unknown outcome remains queryable by its exact identity.
    this.closing = this.gateway.close().then(() => this.workers.close())
      .then(report => ({ ...report, deadlineExceeded })).finally(() => clearTimeout(timer));
    return this.closing;
  }
}

import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";
import { AdmissionController } from "../../admission/controller";
import type { GatewayMetrics, GatewayOptions, GatewayPeer, GatewayRegistry, PeerContext } from "./types";

/** WebSocket upgrade gateway; the synchronization unit's connection class owns the wire protocol. */
export class SocketGateway<P extends GatewayPeer, L extends { release(): void }> {
  private readonly sockets;
  private readonly peers = new Set<P>();
  private readonly counts = new Map<string, number>();
  private readonly timer;
  private stopped = false;
  private closing: Promise<void> | undefined;
  /** Shared authenticated budget, when the host enabled quotas. */
  protected readonly quotas: AdmissionController | undefined;
  private readonly counters: GatewayMetrics = { activeConnections: 0, openedConnections: 0,
    receivedMessages: 0, sentMessages: 0, sentBytes: 0, limitedConnections: 0 };

  /**
   * @param options - Origin policy and bounded resource policy.
   * @param protocol - WebSocket subprotocol the clients must offer.
   * @param registry - Room registry swept with the heartbeat and drained on close.
   * @param connect - Builds one connection for an accepted socket.
   */
  constructor(private readonly options: GatewayOptions, private readonly protocol: string, private readonly registry: GatewayRegistry<L>,
    private readonly connect: (socket: WebSocket, request: IncomingMessage, context: PeerContext, quotas: AdmissionController | undefined) => P) {
    const limits = [options.maxConnections ?? 1000, options.maxConnectionsPerRoom ?? 64,
      options.maxRequests ?? 8, options.maxPayloadBytes ?? 2 * 1024 * 1024,
      options.maxBufferedBytes ?? 8 * 1024 * 1024, options.maxMessagesPerSecond ?? 100, options.handshakeTimeoutMs ?? 10_000, options.permissionTimeoutMs ?? 5000];
    if (limits.some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error("Invalid socket limits");
    if (typeof options.acceptOrigin !== "function") throw new Error("Explicit origin policy required");
    this.quotas = options.admission ? new AdmissionController(options.admission) : undefined;
    this.sockets = new WebSocketServer({ noServer: true, maxPayload: options.maxPayloadBytes ?? 2 * 1024 * 1024,
      perMessageDeflate: false, handleProtocols: protocols => protocols.has(protocol) ? protocol : false });
    this.sockets.on("error", () => { for (const peer of this.peers) peer.close(); });
    this.timer = setInterval(() => { this.registry.sweep(); for (const peer of this.peers) peer.tick(Date.now()); }, 1000);
    this.timer.unref();
  }

  /** @returns Detached small application-frame/resource counters. */
  get metrics(): Readonly<GatewayMetrics> { return { ...this.counters, ...(this.quotas ? { admission: this.quotas.metrics } : {}) }; }

  /** @returns Whether this gateway admits new connections; database health remains a host readiness input. */
  get accepting(): boolean { return !this.stopped; }

  /** Stops new connections/room acquisition while already captured writes retain their durable outcome. */
  stopAdmission(): void { this.stopped = true; }

  /** @param request - Existing Node HTTP upgrade. @param socket - Raw network stream. @param head - Upgrade remainder. @returns Whether this gateway owned the route. */
  handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): boolean {
    if (new URL(request.url ?? "/", "http://localhost").pathname !== (this.options.path ?? "/collaboration")) return false;
    const protocols = request.headers["sec-websocket-protocol"]?.split(",").map(value => value.trim()) ?? [];
    if (this.stopped || this.peers.size >= (this.options.maxConnections ?? 1000)
      || !protocols.includes(this.protocol) || !this.options.acceptOrigin(request.headers.origin, request)) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n"); return true;
    }
    this.sockets.handleUpgrade(request, socket, head, ws => {
      let peer!: P;
      peer = this.connect(ws, request, { metrics: this.counters,
        join: documentId => {
          const count = this.counts.get(documentId) ?? 0;
          if (count >= (this.options.maxConnectionsPerRoom ?? 64)) return false;
          this.counts.set(documentId, count + 1); return true;
        }, left: documentId => {
          this.peers.delete(peer); this.counters.activeConnections = this.peers.size;
          if (documentId) {
            const count = (this.counts.get(documentId) ?? 1) - 1;
            if (count) this.counts.set(documentId, count); else this.counts.delete(documentId);
          }
        } }, this.quotas);
      this.peers.add(peer); this.counters.openedConnections += 1; this.counters.activeConnections = this.peers.size;
    });
    return true;
  }

  /** @param documentId - Already authorized host namespace. @param work - One pinned compatibility/administrative operation. @returns Result with the room pin always released. */
  async withRoom<T>(documentId: string, work: (lease: L) => T | Promise<T>): Promise<T> {
    if (this.stopped) throw new Error("Gateway admission stopped");
    const lease = await this.registry.acquire(documentId);
    try { return await work(lease); } finally { lease.release(); }
  }

  /** @returns Completion after sockets/listeners are closed and previously admitted writes drain. */
  close(): Promise<void> {
    if (this.closing) return this.closing; this.stopAdmission(); clearInterval(this.timer);
    for (const peer of this.peers) peer.close();
    this.closing = (async () => {
      await new Promise<void>(resolve => this.sockets.close(() => resolve())); await this.registry.destroy();
    })();
    return this.closing;
  }
}

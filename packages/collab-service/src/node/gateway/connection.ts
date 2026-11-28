import type { RawData, WebSocket } from "ws";
import type { AdmissionController } from "../../admission/controller";
import type { AdmissionLease } from "../../admission/types";
import { awaitHook } from "../../hooks/deadline";
import { SocketOutbox } from "../outbox";
import type { ConnectionLimits, GatewayMetrics, GatewayPeer, PeerContext } from "./types";

/**
 * One socket's lifetime: input budget, ordered output, handshake deadline, native
 * heartbeat, bounded host hooks, authenticated quota and one-time disposal. The
 * synchronization unit's subclass parses frames and owns hello, dispatch and the room.
 */
export abstract class SocketConnection<M> implements GatewayPeer {
  /** Aborted when the socket is gone; passed to every host hook. */
  protected readonly lifetime = new AbortController();
  /** Ordered, byte-bounded publication. */
  protected readonly outbox: SocketOutbox<M>;
  /** Shared gateway counters. */
  protected readonly metrics: GatewayMetrics;
  private readonly timeout;
  private closedFlag = false;
  private pending = 0;
  private rate = 0;
  private rateEpoch = Date.now();
  private lastPing = Date.now();
  private pong = true;
  private quota: AdmissionLease | undefined;

  /**
   * @param socket - Accepted noServer WebSocket.
   * @param limits - Per-connection budgets.
   * @param context - Gateway counters and room-join budget.
   * @param quotas - Optional shared host-authenticated tenant/actor budget.
   */
  constructor(protected readonly socket: WebSocket, protected readonly limits: ConnectionLimits, protected readonly context: PeerContext,
    private readonly quotas?: AdmissionController) {
    this.metrics = context.metrics;
    this.outbox = new SocketOutbox<M>(socket, limits.maxBufferedBytes ?? 8 * 1024 * 1024, context.metrics);
    this.timeout = setTimeout(() => socket.close(1008, "Authentication timeout"), limits.handshakeTimeoutMs ?? 10_000);
    socket.on("message", (data, binary) => { void this.accept(data, binary); });
    socket.on("pong", () => { this.pong = true; });
    socket.on("close", () => this.dispose()); socket.on("error", () => { socket.terminate(); this.dispose(); });
  }

  /** @returns Whether the connection was disposed. */
  protected get closed(): boolean { return this.closedFlag; }

  /** @param now - Host sweep time. Checks native liveness without a document read. */
  tick(now: number): void {
    if (now - this.lastPing < 15_000 || this.closedFlag) return;
    if (!this.pong) { this.socket.terminate(); return; }
    this.pong = false; this.lastPing = now; this.socket.ping();
  }

  /** Stops the transport; already admitted complete document writes may still finish durably. */
  close(): void { this.socket.terminate(); this.dispose(); }

  /** @param data - Size-bounded frame. @param binary - Whether it was binary. @returns Completion of the subclass's handling. */
  protected abstract receive(data: RawData, binary: boolean): Promise<void>;

  /** @returns The joined room to report on disposal; releases the subclass's room, listeners and leases. */
  protected abstract release(): string | undefined;

  /** Stops the handshake deadline once the connection is authenticated. */
  protected authenticated(): void { clearTimeout(this.timeout); }

  /**
   * @param work - Host hook result.
   * @param timeoutMs - Deadline; default the permission timeout.
   * @returns Settled result, or failure when the deadline passes or the socket closes.
   */
  protected hook<T>(work: T | Promise<T>, timeoutMs = this.limits.permissionTimeoutMs ?? 5000): Promise<T> {
    return awaitHook(work, this.lifetime.signal, timeoutMs, "Socket closed");
  }

  /** @param tenantId - Trusted tenant. @param actorId - Trusted actor. @returns Whether the shared budget admits this connection (always true without quotas). */
  protected admitActor(tenantId: string, actorId: string): boolean {
    if (!this.quotas) return true;
    const quota = this.quotas.connect(tenantId, actorId);
    if (!quota) { this.metrics.limitedConnections += 1; return false; }
    this.quota = quota; return true;
  }

  /** @param bytes - Request bytes. @returns Release for an admitted request, null when the budget refuses, undefined without quotas. */
  protected admitRequest(bytes: number): (() => void) | null | undefined { return this.quota ? this.quota.request(bytes) : undefined; }

  /** @param data - Frame. @param binary - Binary flag. @returns Completion after the input budget check and the subclass's handling. */
  private async accept(data: RawData, binary: boolean): Promise<void> {
    this.metrics.receivedMessages += 1;
    if (Date.now() - this.rateEpoch >= 1000) { this.rateEpoch = Date.now(); this.rate = 0; }
    if (++this.rate > (this.limits.maxMessagesPerSecond ?? 100) || this.pending >= (this.limits.maxRequests ?? 8)) {
      this.metrics.limitedConnections += 1; this.socket.close(1013, "Input budget exceeded"); return;
    }
    this.pending += 1;
    // A handler that throws past its own error replies leaves the protocol state unknown.
    try { await this.receive(data, binary); } catch { this.socket.close(1011, "Request failed"); } finally { this.pending -= 1; }
  }

  /** Releases pins/listeners/leases exactly once, including an in-flight authentication failure. */
  private dispose(): void {
    if (this.closedFlag) return; this.closedFlag = true; this.lifetime.abort(); clearTimeout(this.timeout);
    this.context.left(this.release());
    this.quota?.release(); this.quota = undefined;
  }
}

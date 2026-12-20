import { SocketConnection } from "@quirekit/collab-service/node";
import { WorkbookError } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { workbookRoomBytes } from "../../room/log";
import { presentWorkbookSocketFailure, readWorkbookSocketRequest, workbookSocketAccessWithdrawn } from "../../wire/protocol";
import type { WorkbookSocketMessage, WorkbookSocketRequest } from "../../wire/types";
import { createWorkbookSocketPresence } from "./presence";
import type { WorkbookSocketConnectionOptions, WorkbookSocketHosted } from "./types";

/** Bound WebSocket for one authenticated spreadsheet participant. */
export class WorkbookSocketConnection extends SocketConnection<WorkbookSocketMessage> {
  private readonly owner = uuidv4();
  private lease: (WorkbookSocketHosted & { release(): void }) | undefined;
  private unsubscribe?: (() => void) | undefined;
  private presence?: ReturnType<typeof createWorkbookSocketPresence> | undefined;
  private authenticating = false;
  private joined?: string;
  private actor?: string;
  private heartbeat = 0;
  private wakePending = false;
  private wakeAgain = false;

  /** @param input - Already admitted socket and trusted host resources. */
  constructor(private readonly input: WorkbookSocketConnectionOptions) { super(input.socket, input.options, input.context, input.quotas); }

  /** @param now - Current server time. Renews ephemeral membership and rechecks the reading grant. */
  override tick(now: number): void {
    super.tick(now);
    if (this.closed || !this.lease || now - this.heartbeat < 1200) return;
    this.heartbeat = now;
    try { this.presence?.renew(); } catch (error) { this.lostAccess(error); }
  }

  /** @param data - Bounded gateway frame. @param binary - Binary content is outside this protocol.
   * @returns Completion after its response has been queued and sent. */
  protected async receive(data: unknown, binary: boolean): Promise<void> {
    const request = !binary && readWorkbookSocketRequest(String(data));
    if (!request) { this.socket.close(1008, "Invalid workbook frame"); return; }
    if (request.kind === "hello") {
      if (this.authenticating || this.lease) { this.socket.close(1008, "Unexpected workbook handshake"); return; }
      this.authenticating = true;
      try { await this.hello(request); }
      catch (error) {
        await this.outbox.send({ kind: "error", id: request.id, error: presentWorkbookSocketFailure(error) }).catch(() => undefined);
        this.socket.close(1008, "Workbook admission denied");
      } finally { this.authenticating = false; }
      return;
    }
    const lease = this.lease, actor = this.actor;
    if (!lease || !actor || this.authenticating) { this.socket.close(1008, "Authenticate first"); return; }
    if (request.kind === "selection") {
      this.presence?.receive(request.value);
      return;
    }
    const releaseQuota = this.admitRequest(Buffer.byteLength(String(data)));
    if (releaseQuota === null) {
      await this.send({ kind: "error", id: request.id, error: { code: "resource-limit", message: "The workbook connection is busy." } });
      return;
    }
    try {
      if (request.kind === "sync") {
        const value = lease.room.sync(actor, request.after);
        const participants = this.presence?.members() ?? [];
        const reply = { kind: "synced", id: request.id, value: { ...value, participants } } as const;
        if (workbookRoomBytes(reply) > (this.limits.maxBufferedBytes ?? 8 * 1024 * 1024)) {
          throw new WorkbookError("resource-limit", "The workbook checkpoint exceeds this host's synchronization limit.");
        }
        await this.send(reply);
      } else if (request.kind === "activity") {
        const value = lease.room.activity(actor, request.query);
        const reply = { kind: "activity-page", id: request.id, value } as const;
        if (workbookRoomBytes(reply) > (this.limits.maxBufferedBytes ?? 8 * 1024 * 1024)) {
          throw new WorkbookError("resource-limit", "The workbook history page exceeds this host's synchronization limit.");
        }
        await this.send(reply);
      } else if (request.kind === "finalizations") {
        const value = lease.room.finalizations(actor, request.query);
        await this.send({ kind: "finalization-page", id: request.id, value });
      } else if (request.kind === "stage") {
        const value = await lease.room.stage(actor, request.request);
        const reply = { kind: "staged", id: request.id, value } as const;
        if (workbookRoomBytes(reply) > (this.limits.maxBufferedBytes ?? 8 * 1024 * 1024)) {
          throw new WorkbookError("resource-limit", "The workbook draft exceeds this host's synchronization limit.");
        }
        await this.send(reply);
      } else if (request.kind === "receipt") {
        if (!lease.room.lookupReceipt) throw new WorkbookError("command-unavailable", "This room cannot look up receipts.");
        const value = await lease.room.lookupReceipt(actor, request.operation);
        await this.send({ kind: "receipt-result", id: request.id, value });
      } else {
        const value = await lease.room.submit(actor, request.operation);
        await this.send({ kind: "accepted", id: request.id, value });
      }
    } catch (error) {
      if (!this.closed) await this.send({ kind: "error", id: request.id, error: presentWorkbookSocketFailure(error) });
    } finally { releaseQuota?.(); }
  }

  /** @returns Joined room counted by the gateway, if any. */
  protected release(): string | undefined {
    this.unsubscribe?.();
    this.presence?.close();
    this.lease?.release();
    this.lease = undefined;
    return this.joined;
  }

  /** @param request - Initial authenticated room request. @returns Completion after binding this socket to its current grants. */
  private async hello(request: Extract<WorkbookSocketRequest, { kind: "hello" }>): Promise<void> {
    const identity = await this.hook(this.input.options.authenticate(request.room, request.credential, this.input.request, this.lifetime.signal));
    if (!identity?.actorId || !identity.tenantId || this.closed) throw new WorkbookError("permission-denied", "The workbook room credential is invalid.");
    if (!this.admitActor(identity.tenantId, identity.actorId) || !this.context.join(request.room)) {
      throw new WorkbookError("resource-limit", "The workbook room is at its connection limit.");
    }
    this.joined = request.room;
    const lease = await this.input.registry.acquire(request.room);
    if (this.closed) { lease.release(); return; }
    this.lease = lease;
    this.actor = identity.actorId;
    lease.room.access(identity.actorId);
    this.presence = createWorkbookSocketPresence(lease, this.owner, identity.actorId, request.presence === true,
      message => this.send(message), () => this.wake(), error => this.lostAccess(error));
    this.presence.renew();
    this.authenticated();
    // Arm the connection before the ready frame is delivered so its first request cannot race the handshake.
    this.authenticating = false;
    this.unsubscribe = lease.room.subscribe(identity.actorId, () => this.wake());
    const peers = this.presence.initial();
    await this.send({ kind: "ready", id: request.id, peers, activity: true, stages: true, ...(lease.room.lookupReceipt && { receipts: true }) });
  }

  /** @param error - Current grant or owner check. A fenced room can reconnect; a withdrawn reader must close the workbook. */
  private lostAccess(error: unknown): void {
    if (error instanceof WorkbookError && error.code === "permission-denied") {
      this.socket.close(workbookSocketAccessWithdrawn, "Workbook access withdrawn");
    } else this.socket.close(1012, "Workbook authority unavailable");
  }

  /** Coalesces invalidations without queuing duplicate workbook content. */
  private wake(): void {
    if (this.closed) return;
    if (this.wakePending) { this.wakeAgain = true; return; }
    this.wakePending = true;
    void this.send({ kind: "wake" }).then(() => {
      this.wakePending = false;
      if (this.wakeAgain) { this.wakeAgain = false; this.wake(); }
    }, () => { this.wakePending = false; });
  }

  /** @param message - Detached outbound response. @returns Completion after a fresh read grant check and transmission. */
  private send(message: WorkbookSocketMessage): Promise<void> {
    return this.outbox.send(message, async () => {
      if (!this.actor || !this.lease) return false;
      try { this.lease.room.access(this.actor); return true; }
      catch (error) { this.lostAccess(error); return false; }
    });
  }
}

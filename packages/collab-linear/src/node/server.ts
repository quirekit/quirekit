import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { RoomRegistry, type RegistryHosted } from "@quirekit/collab-service";
import { WebSocketServer, type WebSocket } from "ws";
import { LinearConnection } from "../server/connection";
import { LinearRoom } from "../server/room";
import type { LinearSocketOptions } from "./types";

/** A registry entry around one route C room. */
interface HostedLinearRoom extends RegistryHosted {
  /** The room. */
  readonly linear: LinearRoom;
}

/**
 * Serves route C rooms over WebSocket on an existing HTTP server: one room
 * per document, loaded on its first connection and unloaded after it has had
 * no connection for the idle time (R16), with slow clients disconnected
 * instead of buffering without bound (R9).
 */
export class LinearSocketServer {
  private readonly sockets: WebSocketServer;
  private readonly registry: RoomRegistry<HostedLinearRoom>;
  private readonly sweeper: ReturnType<typeof setInterval>;

  /** @param options - Path, room factory, authentication and limits. */
  constructor(private readonly options: LinearSocketOptions) {
    // Frames are at most 1 MB (R17); the payload limit leaves room for the envelope.
    this.sockets = new WebSocketServer({ noServer: true, maxPayload: 2 * 1024 * 1024 });
    const idleMs = options.idleMs ?? 10 * 60_000;
    this.registry = new RoomRegistry<HostedLinearRoom>({ idleMs, maxRooms: options.maxRooms ?? 100, openRoom: async (documentId) => {
      const room = await LinearRoom.open(await options.room(documentId));
      options.opened?.(documentId, room);
      return hosted(documentId, room);
    } });
    this.sweeper = setInterval(() => this.registry.sweep(), Math.min(idleMs, 30_000));
    this.sweeper.unref?.();
  }

  /**
   * Takes an HTTP upgrade addressed to the service.
   *
   * @param request - Upgrade request.
   * @param socket - Its socket.
   * @param head - First packet.
   * @returns Whether the request was for this service; others are left to the caller.
   */
  handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): boolean {
    const documentId = documentOf(request.url, this.options.path);
    if (documentId === null) return false;
    this.sockets.handleUpgrade(request, socket, head, (ws) => { void this.accept(ws, documentId); });
    return true;
  }

  /** @param documentId - Document. @returns Its open room, opening it when needed; the caller releases nothing. */
  async room(documentId: string): Promise<LinearRoom> {
    const entry = await this.registry.acquire(documentId);
    entry.release();
    return entry.linear;
  }

  /** @returns Completion once every connection is closed and every room unloaded. */
  async close(): Promise<void> {
    clearInterval(this.sweeper);
    for (const client of this.sockets.clients) client.terminate();
    await this.registry.destroy();
  }

  /** @param ws - Accepted socket. @param documentId - Its document. @returns Completion once the room is attached. */
  private async accept(ws: WebSocket, documentId: string): Promise<void> {
    let room: HostedLinearRoom & { release(): void };
    try { room = await this.registry.acquire(documentId); } catch (error) { this.options.onError?.(error, documentId); ws.close(1013, "unavailable"); return; }
    const limit = this.options.maxBufferedBytes ?? 16 * 1024 * 1024;
    const connection = new LinearConnection(room.linear, {
      send: (frame) => { if (ws.bufferedAmount > limit) ws.close(4008, "slow-client"); else ws.send(frame); },
      close: (reason) => ws.close(4000, reason.slice(0, 120))
    }, { authenticate: (token) => this.options.authenticate(token, documentId) });
    ws.on("message", (data, binary) => {
      if (binary) { ws.close(1003, "text-frames-only"); return; }
      connection.receive(Array.isArray(data) ? Buffer.concat(data).toString("utf8") : Buffer.from(data as ArrayBuffer).toString("utf8"));
    });
    ws.on("close", () => { connection.closedByClient(); room.release(); });
  }
}

/** @param documentId - Document. @param room - Its opened room. @returns Registry entry; unloading snapshots the room first. */
function hosted(documentId: string, room: LinearRoom): HostedLinearRoom {
  return {
    linear: room,
    room: {
      clock: { documentId },
      get state() { return { stopped: room.closed, pending: room.pending }; },
      drain: () => room.compact(true),
      destroy: () => { void room.compact(true); room.close("unloaded"); }
    },
    presence: { sweep: () => undefined, destroy: () => undefined }
  };
}

/** @param url - Request URL. @param path - Service path. @returns Document id, or null when the URL is not the service's. */
function documentOf(url: string | undefined, path: string): string | null {
  if (url === undefined) return null;
  const pathname = url.split("?")[0]!;
  if (!pathname.startsWith(`${path}/`)) return null;
  try {
    const id = decodeURIComponent(pathname.slice(path.length + 1));
    return id.length > 0 && !id.includes("/") ? id : null;
  } catch { return null; }
}

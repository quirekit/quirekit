import { randomBytes } from "node:crypto";
import type { ViteDevServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import type { Room } from "./types";

const megabyte = 1024 * 1024;
/** @returns An opaque 192-bit capability. */
function token(): string {
  return randomBytes(24).toString("base64url");
}

/** @param http - Same-origin server. Only a successful room handshake permits traffic. */
export function relay(http: NonNullable<ViteDevServer["httpServer"]>): void {
  const rooms = new Map<string, Room>();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 24 * megabyte, perMessageDeflate: false });
  let total = 0;
  /** @param room - Expired or revoked room. */
  function remove(room: Room): void {
    if (!rooms.delete(room.id)) return;
    total -= room.size;
    room.frames.length = 0;
    for (const peer of room.peers) peer.close(4001, "ended");
  }
  const timer = setInterval(() => {
    for (const room of rooms.values()) if (room.expires <= Date.now()) remove(room);
  }, 30000).unref();
  http.once("close", () => {
    clearInterval(timer);
    for (const room of rooms.values()) remove(room);
    sockets.close();
  });
  http.on("upgrade", (request, socket, head) => {
    if (request.url !== "/board-room") return;
    const origin = request.headers.origin;
    if (
      !origin ||
      !["https://" + request.headers.host, "http://" + request.headers.host].includes(origin) ||
      sockets.clients.size >= 128
    )
      return void socket.destroy();
    sockets.handleUpgrade(request, socket, head, (client) => {
      let room: Room | undefined,
        owner = false,
        writer = false;
      const deadline = setTimeout(() => client.terminate(), 15000).unref();
      client.on("error", () => client.terminate());
      client.on("close", () => {
        clearTimeout(deadline);
        room?.peers.delete(client);
        if (room && !room.frames.length) remove(room);
      });
      client.on("message", (raw, binary) => {
        if (client.readyState !== WebSocket.OPEN) return;
        const deny = () => client.close(1008, "denied");
        if (!room) {
          if (binary || raw.toString().length > 512) return deny();
          try {
            const hello = JSON.parse(raw.toString());
            if (hello?.create === true && rooms.size < 64 && total < 128 * megabyte) {
              room = {
                id: token(),
                edit: token(),
                view: token(),
                peers: new Set(),
                size: 0,
                frames: [],
                expires: Date.now() + 86400000
              };
              owner = writer = true;
              rooms.set(room.id, room);
              room.peers.add(client);
              client.send(JSON.stringify({ id: room.id, view: room.view, edit: room.edit }));
              return;
            }
            const existing = rooms.get(hello?.id);
            if (
              !existing ||
              !existing.frames.length ||
              existing.expires <= Date.now() ||
              existing.peers.size >= 20 ||
              (hello.access !== existing.view && hello.access !== existing.edit)
            )
              return deny();
            writer = hello.access === existing.edit;
            room = existing;
            room.peers.add(client);
            clearTimeout(deadline);
            client.send(JSON.stringify({ writer }));
            for (const frame of room.frames) client.send(frame);
            client.send("ready");
            return;
          } catch {
            return deny();
          }
        }
        if (!rooms.has(room.id) || room.expires <= Date.now() || !writer) return deny();
        if (!binary && owner && raw.toString() === "revoke") return remove(room);
        if (!binary || !Buffer.isBuffer(raw) || raw.length < 30) return deny();
        // A single baseline precedes durable deltas. Presence packets are never retained.
        const kind = raw[0];
        if (!room.frames.length ? !owner || kind !== 0 : kind !== 1 && kind !== 2) return deny();
        if (kind === 2 && raw.length > 65536) return deny();
        if (kind !== 2) {
          if (room.frames.length >= 20000 || room.size + raw.length > 48 * megabyte || total + raw.length > 192 * megabyte)
            return deny();
          room.frames.push(raw);
          room.size += raw.length;
          total += raw.length;
        }
        if (kind === 0) {
          clearTimeout(deadline);
          client.send("ready");
          return;
        }
        for (const peer of room.peers) {
          if (peer === client || peer.readyState !== WebSocket.OPEN) continue;
          if (peer.bufferedAmount > 48 * megabyte) peer.close(1013, "slow");
          else peer.send(raw);
        }
      });
    });
  });
}

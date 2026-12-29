import { sharedBook } from "../../../src/board/collaboration/shared";
import { createWhiteboardDocument, readWhiteboardDocument, type WhiteboardScene } from "@quirekit/whiteboard";
import { cipher } from "./cipher";
import type { Session } from "./types";

/** @param lost - Refresh the host controls when a room closes.
 * @param scene - Explicitly shared copy, omitted when joining via an invitation.
 * @returns A live encrypted transport after validating the common starting scene.
 */
export async function openRoom(lost: () => void, scene?: WhiteboardScene): Promise<Session> {
  const fragment = scene ? undefined : /^#board=([\w-]{32})\.([\w-]{32})\.([\w-]{43})$/.exec(location.hash);
  if (!scene && !fragment) throw new Error("link");
  const codec = await cipher(fragment?.[3]);
  const url = new URL("/board-room", location.origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    let id = fragment?.[1] ?? "",
      writer = !!scene,
      closed = false,
      ready = false,
      accepted = false;
    let baseline = scene ? sharedBook(scene) : undefined,
      links: Session["links"];
    let receive: ((packet: string) => void) | undefined, disconnected: (() => void) | undefined;
    const queue: string[] = [];
    let inbound = Promise.resolve(),
      outbound = Promise.resolve();
    const timeout = setTimeout(stop, 20000);
    /** End exactly once, including handshake timeout or a delayed codec failure. */
    function stop(): void {
      if (closed) return;
      closed = true;
      clearTimeout(timeout);
      socket.close();
      if (!ready) reject(new Error("invitation"));
      else {
        disconnected?.();
        lost();
      }
    }
    /** @param revoke - Revoke every link on an explicit owner stop. */
    function close(revoke = false): void {
      if (closed) return;
      if (revoke && links && socket.readyState === 1) socket.send("revoke");
      disconnected = undefined;
      stop();
    }
    const transport: Session["transport"] = {
      subscribe(listener, onDisconnect) {
        if (closed || receive) throw new Error("closed");
        receive = listener;
        disconnected = onDisconnect;
        for (const packet of queue) listener(packet);
        queue.length = 0;
        return () => close(!!links);
      },
      send(packet) {
        if (closed || !writer) return;
        const kind = JSON.parse(packet).kind;
        // The relay delivers the complete log before ready. Do not upload another member's snapshot on join.
        if (kind === "join") return;
        outbound = outbound
          .then(async () => {
            if (closed) return;
            const frame = await codec.seal(id, kind === "update" ? 1 : 2, packet);
            if (!closed) socket.send(frame);
          })
          .catch(stop);
      }
    };
    /** @param data - Transport handshake or encrypted frame. Decryption must never reorder concurrent edits. */
    async function process(data: unknown): Promise<void> {
      if (closed) return;
      if (!accepted) {
        if (typeof data !== "string") throw new Error("handshake");
        const handshake = JSON.parse(data);
        if (scene) {
          if (
            ![handshake.id, handshake.view, handshake.edit].every((token) => typeof token === "string" && /^[\w-]{32}$/.test(token))
          )
            throw new Error("tokens");
          id = handshake.id;
          const link = (access: string) => location.origin + location.pathname + "#board=" + id + "." + access + "." + codec.key;
          links = { view: link(handshake.view), edit: link(handshake.edit) };
          socket.send(await codec.seal(id, 0, JSON.stringify(baseline)));
        } else writer = handshake.writer === true;
        accepted = true;
      } else if (data === "ready" && !ready && baseline) {
        const document = readWhiteboardDocument({ ...createWhiteboardDocument(id, "QuireKit"), scene: baseline });
        ready = true;
        clearTimeout(timeout);
        resolve({ document, transport, readOnly: !writer, ...(links ? { links } : {}), close });
      } else if (data instanceof ArrayBuffer) {
        const { kind, text } = await codec.open(id, data);
        if (kind === 0 && !baseline) baseline = JSON.parse(text);
        else if (kind !== 0 && baseline) {
          if (receive) receive(text);
          else if (queue.length < 20000) queue.push(text);
          else throw new Error("limit");
        } else throw new Error("protocol");
      } else throw new Error("protocol");
    }
    socket.onmessage = (event) => {
      inbound = inbound.then(() => process(event.data)).catch(stop);
    };
    socket.onopen = () => socket.send(JSON.stringify(scene ? { create: true } : { id, access: fragment![2] }));
    socket.onclose = socket.onerror = stop;
  });
}

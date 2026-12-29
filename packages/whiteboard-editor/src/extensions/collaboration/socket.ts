import { whiteboardMaximumBytes } from "@quirekit/whiteboard";
import type { WhiteboardSocketOptions, WhiteboardTransport } from "./types";

/**
 * @param options - Host-owned authentication, participant and room endpoint.
 * @returns Reusable adapter opening one ordered socket per explicit membership.
 */
export function createWhiteboardSocketTransport(options: WhiteboardSocketOptions): WhiteboardTransport {
  let write: ((packet: string) => void) | undefined;
  return {
    ...(options.name && { name: options.name }),
    ...(options.participantId && { participantId: options.participantId }),
    send(packet) {
      if (!write) throw new Error("No active whiteboard socket");
      write(packet);
    },
    subscribe(receive, disconnected) {
      if (write) throw new Error("Use a separate transport per editor");
      const socket = options.connect();
      if (socket.readyState > 1) throw new Error("Socket closed");
      const lifetime = new AbortController();
      const listeners = { signal: lifetime.signal };
      const queue: string[] = [];
      let pending = 0;
      /** Release only the connection created by this subscription. */
      function stop(): void {
        if (lifetime.signal.aborted) return;
        lifetime.abort();
        queue.length = 0;
        write = undefined;
        socket.close();
      }
      /** Keep the live board editable and let the user rejoin with a fresh authenticated connection. */
      function drop(): void {
        if (lifetime.signal.aborted) return;
        stop();
        disconnected?.();
      }
      // An explicit join immediately emits the handshake and local changes. Buffer in order until open.
      write = (packet) => {
        if (socket.readyState === 1) socket.send(packet);
        else if (socket.readyState === 0 && (pending += packet.length) <= whiteboardMaximumBytes * 2 && queue.length < 2048)
          queue.push(packet);
        else queueMicrotask(drop);
      };
      socket.addEventListener(
        "open",
        () => {
          for (const packet of queue) socket.send(packet);
          queue.length = 0;
        },
        listeners
      );
      socket.addEventListener(
        "message",
        (event) => {
          if (typeof event.data === "string") receive(event.data);
        },
        listeners
      );
      socket.addEventListener("close", drop, listeners);
      socket.addEventListener("error", drop, listeners);
      return stop;
    }
  };
}

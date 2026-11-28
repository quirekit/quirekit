import type { SessionTransport } from "./types";

/**
 * Transport over the platform `WebSocket`, in browsers and in Node 22+. The
 * server's close reason, such as `expired` or `drain`, reaches the session.
 *
 * @param url - Room address, or a function building it for each connection.
 * @returns Transport.
 */
export function webSocketTransport(url: string | (() => string)): SessionTransport {
  return {
    open(handlers) {
      const socket = new WebSocket(typeof url === "string" ? url : url());
      let closed = false;
      socket.onopen = () => handlers.opened();
      socket.onmessage = (event: MessageEvent) => { if (typeof event.data === "string") handlers.frame(event.data); };
      socket.onclose = (event: CloseEvent) => { if (!closed) { closed = true; handlers.closed(event.reason || "closed"); } };
      return {
        send: (frame) => { if (socket.readyState === WebSocket.OPEN) socket.send(frame); },
        close: () => { closed = true; socket.close(1000, "replaced"); }
      };
    }
  };
}

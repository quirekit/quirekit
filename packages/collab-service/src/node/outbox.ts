import type { OutboxMetrics, OutboxSocket } from "./types";

const OPEN = 1;

/** Per-socket ordered publication with a byte budget before awaited authorization or socket send. */
export class SocketOutbox<M> {
  private queued = 0;
  private tail: Promise<void> = Promise.resolve();

  /** @param socket - Accepted transport. @param limit - Maximum staged/socket-buffered bytes. @param metrics - Gateway-owned small counters. */
  constructor(private readonly socket: OutboxSocket, private readonly limit: number, private readonly metrics: OutboxMetrics) {}

  /** @param message - Bounded immutable wire facts. @param permitted - Optional final read-authority check. @returns Ordered completion; overload closes so the durable version can be resumed. */
  send(message: M, permitted?: () => Promise<boolean>): Promise<void> {
    const text = JSON.stringify(message), bytes = Buffer.byteLength(text);
    if (this.socket.readyState !== OPEN) return Promise.reject(new Error("Socket closed"));
    if (this.queued + this.socket.bufferedAmount + bytes > this.limit) {
      this.metrics.limitedConnections += 1; this.socket.close(1013, "Output budget exceeded");
      return Promise.reject(new Error("Socket output budget exceeded"));
    }
    this.queued += bytes;
    const result = this.tail.catch(() => undefined).then(async () => {
      let staged = true;
      try {
        if (permitted && !await permitted()) { this.socket.close(1008, "Read access withdrawn"); throw new Error("Read access withdrawn"); }
        if (this.socket.readyState !== OPEN) throw new Error("Socket closed");
        // Staged bytes transfer to the socket buffer synchronously at send, so no second
        // unbounded publication queue hides behind asynchronous permission checks.
        this.queued -= bytes; staged = false;
        await new Promise<void>((resolve, reject) => this.socket.send(text, error => {
          if (error) reject(error); else { this.metrics.sentMessages += 1; this.metrics.sentBytes += bytes; resolve(); }
        }));
      } catch (error) {
        if (staged) this.queued -= bytes;
        if (permitted && this.socket.readyState === OPEN) this.socket.close(1011, "Publication unavailable");
        throw error;
      }
    });
    this.tail = result; return result;
  }
}

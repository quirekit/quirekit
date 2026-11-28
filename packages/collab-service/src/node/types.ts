/** The part of a WebSocket the outbox uses; `ws` sockets satisfy it. */
export interface OutboxSocket {
  /** Transport state; 1 is open. */
  readonly readyState: number;
  /** Bytes accepted by the transport but not yet written. */
  readonly bufferedAmount: number;
  /** @param data - Text frame. @param done - Completion or write failure. */
  send(data: string, done: (error?: Error) => void): void;
  /** @param code - Close code. @param reason - Close reason. */
  close(code: number, reason: string): void;
}

/** Gateway-owned counters the outbox updates. */
export interface OutboxMetrics {
  /** Connections stopped by an explicit resource budget. */
  limitedConnections: number;
  /** Successfully sent application frames. */
  sentMessages: number;
  /** Outgoing application bytes. */
  sentBytes: number;
}

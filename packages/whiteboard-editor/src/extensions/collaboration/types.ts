import type { Point } from "../../plugin";
export type { WhiteboardTransport } from "../../plugin";
/** Per-object or structural register. A null value is a deletion. */
export interface Change {
  /** Page identity, empty for book order. */ page: string;
  /** Isolated register namespace. */ kind: "page" | "order" | "stack" | "item" | "file" | "workshop";
  /** Object or file identity. */ id: string;
  /** JSON-compatible native content. */ value: unknown;
}
export type Versioned = Change & { clock: number; actor: string };
export type Cursor = Point & { page: string; name: string; selection: string[]; time: number };

/** Provide a fresh authenticated socket bound to a single authorized document room. */
export interface WhiteboardSocketOptions {
  /** User-facing pointer and comment name. */
  readonly name?: string;
  /** Stable opaque per-room key for changing the same vote after reconnecting. */
  readonly participantId?: string;
  /** @returns A new opening or open socket. The adapter closes it on leave. */
  connect(): WebSocket;
}

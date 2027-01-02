import type { ActivityHint } from "../records/types";
import type { WireDelta } from "../wire/codec";

/**
 * Compatibility list a client must match to join a room (R13). The trusted
 * assembly declares each version; nothing hashes arbitrary functions.
 */
export interface Compatibility {
  /** Wire protocol version. */
  readonly protocol: number;
  /** Delta codec version. */
  readonly codec: number;
  /** Key policy version. */
  readonly keys: number;
  /** Transform rules version. */
  readonly rules: number;
  /** Versions of the feature packages' synchronization rules (server plugins), by package. */
  readonly plugins: Readonly<Record<string, string>>;
  /** Schema fingerprint. */
  readonly schema: string;
}

/** One accepted change as it travels and is chained. */
export interface WireEntry {
  /** Client id. */
  readonly client: string;
  /** Client sequence number. */
  readonly seq: number;
  /** Change, rebased onto the previous entry. */
  readonly delta: WireDelta;
  /** The server's corrections, applied after `delta`. */
  readonly repair?: WireDelta | undefined;
  /** Chain hash: of the previous entry's hash and this entry. */
  readonly hash: string;
}

/** One change in a submission. */
export interface WireChange {
  /** Client sequence number. */
  readonly seq: number;
  /** Change in the client's frame. */
  readonly delta: WireDelta;
  /** Set on undo and redo, which the server refuses rather than let them take others' content. */
  readonly undo?: true | undefined;
  /** Operation hint for the collaboration record; stored, never broadcast. */
  readonly activity?: ActivityHint | undefined;
}

/** What happened to one change of an attempt. */
export type Outcome =
  | { readonly seq: number; readonly status: "accepted" }
  | { readonly seq: number; readonly status: "rejected"; readonly reason: string }
  | { readonly seq: number; readonly status: "unprocessed" };

/** The stored result of one attempt, returned unchanged to every repeat of it (R2). */
export interface Receipt {
  /** Attempt id. */
  readonly attempt: string;
  /** Room version when the attempt finished. */
  readonly version: number;
  /** Outcome of each change, in order. */
  readonly outcomes: readonly Outcome[];
}

/** Why a room refused a client at hello. */
export type Refusal = "incompatible" | "forbidden" | "expired";

/** Client to server. Every message carries the generation the client knows; null before the first welcome. */
export type ClientMessage = { readonly generation: string | null } & (
  | { readonly type: "hello"; readonly request: string; readonly client: string; readonly version: number; readonly hash: string | null;
    readonly compat: Compatibility; readonly token: string }
  | { readonly type: "submit"; readonly attempt: string; readonly version: number; readonly changes: readonly WireChange[] }
  | { readonly type: "pull"; readonly request: string; readonly version: number }
  | { readonly type: "presence"; readonly version: number; readonly anchor: number; readonly head: number; readonly ranges?: readonly PresenceRange[] | undefined }
  | { readonly type: "away" }
  | { readonly type: "leave" }
  | { readonly type: "ping" }
  | { readonly type: "pong" });

/** One selected range of a selection that is not a single text range, such as a table cell selection: `[from, to]` at the presence version. */
export type PresenceRange = readonly [number, number];

/** Server to client. Every message carries the room's generation. */
export type ServerMessage = { readonly generation: string } & (
  | { readonly type: "welcome"; readonly request: string; readonly version: number; readonly hash: string;
    readonly entries?: readonly WireEntry[]; readonly snapshot?: unknown; readonly last?: Receipt; readonly refused?: Refusal }
  | { readonly type: "queued"; readonly attempt: string; readonly position: number }
  | { readonly type: "started"; readonly attempt: string }
  | { readonly type: "entries"; readonly start: number; readonly entries: readonly WireEntry[]; readonly request?: string | undefined }
  | ({ readonly type: "result" } & Receipt)
  | { readonly type: "snapshot"; readonly request: string; readonly doc: unknown; readonly version: number; readonly hash: string }
  | { readonly type: "busy"; readonly attempt: string; readonly retryMs: number }
  | { readonly type: "forbidden" }
  | { readonly type: "presence"; readonly client: string; readonly user?: string | undefined; readonly name: string; readonly version: number; readonly anchor: number; readonly head: number;
    readonly ranges?: readonly PresenceRange[] | undefined }
  | { readonly type: "leave"; readonly client: string }
  | { readonly type: "drain"; readonly deadline: number }
  | { readonly type: "ping" }
  | { readonly type: "pong"; readonly version?: number | undefined });

/** Timers, injectable so fault tests run on a manual clock. */
export interface Clock {
  /** @returns Milliseconds. */
  now(): number;
  /** @param run - Callback. @param ms - Delay. @returns Handle. */
  setTimeout(run: () => void, ms: number): unknown;
  /** @param handle - Handle from `setTimeout`. */
  clearTimeout(handle: unknown): void;
}

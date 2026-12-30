import type { Node, Schema } from "@quirekit/pm-model";
import type { AttemptRecord, ReceiptLookup } from "@quirekit/collab-service";
import type { AuthorityOptions } from "../authority/types";
import type { ActivityHint, EntryFacts, RoomRecordsOptions } from "../records/types";
import type { Clock, Compatibility, Receipt, ServerMessage, WireEntry } from "../protocol/types";
import type { RoomPeers } from "./peers";
import type { FairQueue } from "./queue";
import type { RoomState } from "./state";

/** One stored entry: the broadcast wire form, plus record facts that are stored only (R20). */
export interface StoredEntry extends WireEntry {
  /** Actor who made the change. */
  readonly actor: string;
  /** Acceptance time, epoch milliseconds. */
  readonly acceptedAt: number;
  /** Actor display name at acceptance. */
  readonly actorName?: string | undefined;
  /** Operation hint, if the client sent one. */
  readonly activity?: ActivityHint | undefined;
  /** What the entry changed, when the room keeps records. */
  readonly facts?: EntryFacts | undefined;
}

/** The document at one version of a generation. */
export interface LinearSnapshot {
  /** Storage generation. */
  readonly generation: string;
  /** Version of the document. */
  readonly version: number;
  /** Chain hash at that version. */
  readonly hash: string;
  /** Document JSON. */
  readonly doc: unknown;
  /** When the snapshot was taken, epoch milliseconds. */
  readonly at?: number | undefined;
}

/** One atomic write: the attempt's receipt and the entries it accepted (R11). */
export interface LinearWrite {
  /** Exact attempt and its receipt. */
  readonly attempt: AttemptRecord<Receipt>;
  /** Sequence numbers the attempt accepted, as operation ids. */
  readonly operations: readonly string[];
  /** Accepted entries, following the stored version. */
  readonly entries: readonly StoredEntry[];
}

/** Storage of one document for route C. */
export interface LinearStore {
  /** @returns The latest snapshot and the entries after it. */
  load(): Promise<{ readonly snapshot: LinearSnapshot; readonly entries: readonly StoredEntry[] }>;
  /** @param client - Client id. @param attempt - Attempt id. @returns Stored facts for the attempt. */
  lookup(client: string, attempt: string): Promise<ReceiptLookup<Receipt>>;
  /** @param client - Client id. @returns The receipt of the client's latest attempt. */
  last(client: string): Promise<Receipt | null>;
  /** @param write - Receipt and entries, written together or not at all. @returns Completion after the write is durable. */
  append(write: LinearWrite): Promise<void>;
  /** @param snapshot - Document at an entry boundary of the current generation (R12). @returns Completion once stored. */
  snapshot(snapshot: LinearSnapshot): Promise<void>;
  /**
   * Drops entries before the newest stored snapshot at or below a version;
   * receipts and attempt identities stay until their client retires (6.1).
   *
   * @param version - Oldest version the room still has to serve.
   * @returns Version of the snapshot that became the first retained one.
   */
  trim(version: number): Promise<number>;
  /** @param snapshot - Document replacing everything under a new generation (R16). @returns Completion once stored. */
  replace(snapshot: LinearSnapshot): Promise<void>;
  /** @param client - Client id to retire; its later requests are answered `expired` (6.1). @returns Completion. */
  retire(client: string): Promise<void>;
  /** @returns Record watermark of the current generation: every version up to it belongs to an appended record (R20). */
  recordWatermark(): Promise<number>;
  /** @param generation - Generation the watermark belongs to; a stale one is ignored. @param version - New watermark. @returns Completion. */
  setRecordWatermark(generation: string, version: number): Promise<void>;
}

/** Retention and snapshot policy (R12). */
export interface RetentionPolicy {
  /** Entries always kept; default 10,000. */
  readonly entries?: number | undefined;
  /** Milliseconds of entries always kept; default 30 minutes. */
  readonly ms?: number | undefined;
  /** Entries between snapshots; default 1,000. */
  readonly snapshotEntries?: number | undefined;
  /** Milliseconds between snapshots; default 5 minutes. */
  readonly snapshotMs?: number | undefined;
}

/** What a room reports to its host. */
export type RoomReport =
  | { readonly type: "snapshot"; readonly version: number }
  | { readonly type: "audit-failed"; readonly version: number; readonly reason: string }
  | { readonly type: "snapshot-failed"; readonly version: number; readonly error: unknown }
  | { readonly type: "trim-deferred"; readonly version: number; readonly records: number };

/** One connection as the room sees it. */
export interface LinearPeer {
  /** Client id from the hello. */
  readonly client: string;
  /** Actor from the host's authentication. */
  readonly actor: LinearActor;
  /** @param message - Message for this connection. */
  send(message: ServerMessage): void;
  /** @param reason - Why the room closes the connection. */
  close(reason: string): void;
}

/** What the host's authentication and authorization decided. */
export interface LinearActor {
  /** Stable actor id. */
  readonly id: string;
  /** Display name for presence. */
  readonly name: string;
  /** Whether the actor may submit. */
  readonly writable: boolean;
}

/** The document at one version of a room, which a change made on a member's behalf starts from. */
export interface RoomBase {
  /** Storage generation. */
  readonly generation: string;
  /** Version of the document. */
  readonly version: number;
  /** The document. */
  readonly doc: Node;
}

/** A change a server makes on a member's behalf. */
export interface RoomEdit {
  /** Whose change it is: records name them, and it joins the undo history of their pages. */
  readonly actor: Pick<LinearActor, "id" | "name">;
  /** Document the change was made on, as `exclusive` gave it; what others changed since is kept. */
  readonly base: RoomBase;
  /** The changed document, in the room's schema. */
  readonly doc: Node;
  /** Hint for the collaboration record. */
  readonly activity?: ActivityHint | undefined;
}

/** Outcome of a change made on a member's behalf. */
export type RoomEditResult =
  | { readonly accepted: true; readonly version: number }
  /** `reason` is a rejection code, `generation` when the document was replaced since, `stale` when the room no longer has the base, or `closed`. */
  | { readonly accepted: false; readonly version: number; readonly reason: string };

/** Room configuration. */
export interface LinearRoomOptions {
  /** Document schema. */
  readonly schema: Schema;
  /** Validators, repairers, reconcilers and plugins of the authority. */
  readonly authority?: AuthorityOptions | undefined;
  /** Storage. */
  readonly store: LinearStore;
  /** Compatibility list clients must match. */
  readonly compat: Compatibility;
  /** Clock for record timestamps. */
  readonly now?: (() => number) | undefined;
  /** Timers for drains and presence limits; default the global ones. */
  readonly clock?: Clock | undefined;
  /** Serialized bytes of a submission holding a single change; default 4 MB (R17). */
  readonly maxChangeBytes?: number | undefined;
  /** Changes per submission; default 64 (R9). */
  readonly maxChanges?: number | undefined;
  /** Serialized change bytes per submission; default 1 MB (R9). */
  readonly maxSubmitBytes?: number | undefined;
  /** Processing time of one submission before its remaining changes are left for the next; default 50 ms (R9). */
  readonly maxSubmitMs?: number | undefined;
  /** Queued submissions; default 256 (R9). */
  readonly maxQueue?: number | undefined;
  /** Queued bytes; default 16 MB (R9). */
  readonly maxQueueBytes?: number | undefined;
  /** Suggested retry delay when busy; default 1000 ms. */
  readonly retryMs?: number | undefined;
  /** Retention and snapshots. */
  readonly retention?: RetentionPolicy | undefined;
  /** Collaboration records; the authority then reports entry facts (11.1). */
  readonly records?: RoomRecordsOptions | undefined;
  /** @param report - Snapshot, audit and storage events. */
  readonly report?: ((report: RoomReport) => void) | undefined;
}

/** Transport side of one server connection. */
export interface ConnectionOutput {
  /** @param frame - Frame for the client. */
  send(frame: string): void;
  /** @param reason - Why the server closes the connection. */
  close(reason: string): void;
}

/** Configuration of server connections. */
export interface ConnectionOptions {
  /** @param token - Host token from the hello. @returns The actor, or null to refuse. */
  readonly authenticate: (token: string) => LinearActor | null | Promise<LinearActor | null>;
  /** Largest frame; default 1 MB (R17). */
  readonly frameBytes?: number | undefined;
  /** Clock for dropping idle fragments. */
  readonly now?: (() => number) | undefined;
}

/** Submission budgets of a room (R9, R17). */
export interface SubmitLimits {
  /** Changes per submission. */
  readonly changes: number;
  /** Bytes of a submission with several changes. */
  readonly bytes: number;
  /** Bytes of a submission with a single change. */
  readonly change: number;
  /** Processing milliseconds of one submission. */
  readonly ms: number;
}

/** A server message before the room adds its generation. */
export type RoomMessage = ServerMessage extends infer M ? M extends unknown ? Omit<M, "generation"> : never : never;

/** What a room's submissions need from it. */
export interface SubmissionContext {
  /** Room configuration. */
  readonly options: LinearRoomOptions;
  /** Serial fair queue. */
  readonly queue: FairQueue;
  /** Connections. */
  readonly peers: RoomPeers;
  /** @returns Current state. */
  state(): RoomState;
  /** @returns Whether the room stopped. */
  closed(): boolean;
  /** @param reason - Why the room stops. */
  close(reason: string): void;
  /** @returns Record time. */
  now(): number;
  /**
   * Runs after a commit that accepted entries: records, listeners, snapshots.
   *
   * @param state - State that committed.
   * @param entries - Stored entries.
   * @param first - Version of the first.
   * @param now - Acceptance time.
   * @returns Completion.
   */
  committed(state: RoomState, entries: readonly StoredEntry[], first: number, now: number): Promise<void>;
}

import type { EntryFacts, RecordClassifier, RecordKind } from "@quirekit/collab-contract";
import type { ActivityStore, PendingActivityEvent } from "@quirekit/edit-history";
import type { WireDelta } from "../wire/codec";

export type { EntryFacts, RecordClassifier, RecordKind };

/** How the editor says a change was made; it informs the record and never decides the change (4.3). */
export interface ActivityHint {
  /** Operation id the record keeps; undo and redo refer to it. */
  readonly operation: string;
  /** Input class of the transaction. */
  readonly input?: "typing" | "paste" | "cut" | "drop" | "undo" | "redo" | "command" | undefined;
  /** Record kind a command proposes, such as `table.insert-row`. */
  readonly kind?: string | undefined;
  /** Facts of the proposed kind. */
  readonly facts?: Readonly<Record<string, unknown>> | undefined;
  /** Client time, epoch milliseconds. */
  readonly occurredAt?: number | undefined;
  /** Operation an undo or redo reverses. */
  readonly undoes?: string | undefined;
}

/** One stored entry as record derivation reads it. */
export interface RecordedEntry {
  /** Version the entry produced. */
  readonly version: number;
  /** Client id. */
  readonly client: string;
  /** Change, rebased. */
  readonly delta: WireDelta;
  /** The server's corrections in the same version. */
  readonly repair?: WireDelta | undefined;
  /** Actor id. */
  readonly actor: string;
  /** Actor display name at acceptance. */
  readonly actorName?: string | undefined;
  /** Acceptance time, epoch milliseconds. */
  readonly acceptedAt: number;
  /** The editor's hint. */
  readonly activity?: ActivityHint | undefined;
  /** What the entry changed. */
  readonly facts?: EntryFacts | undefined;
}

/** Options of record derivation. */
export interface DeriveOptions {
  /** Document id. */
  readonly documentId: string;
  /** Storage generation, the records' epoch. */
  readonly generation: string;
  /** Feature classifiers, in order. */
  readonly classify?: readonly RecordClassifier[] | undefined;
  /** Typing within this gap merges into one record; default 3 s. */
  readonly mergeMs?: number | undefined;
  /** Characters of content kept per side; default 2,000. */
  readonly maxContent?: number | undefined;
  /** Current time: groups idle longer than the merge gap are final. */
  readonly now: number;
}

/** Collaboration records of a room (11.1, R20). */
export interface RoomRecordsOptions {
  /** The host's activity store from `@quirekit/edit-history`. */
  readonly store: ActivityStore;
  /** Document id of the records. */
  readonly documentId: string;
  /** Feature classifiers. */
  readonly classify?: readonly RecordClassifier[] | undefined;
  /** Typing merge gap; default 3 s. */
  readonly mergeMs?: number | undefined;
  /** Delay before retrying a failed append; default 5 s. */
  readonly retryMs?: number | undefined;
  /** Reconnects within this window continue a session; default 60 s. */
  readonly sessionGraceMs?: number | undefined;
}

/** Value of a `linear-position` anchor (11.3). */
export interface LinearTarget {
  /** Generation of the anchor. */
  readonly generation: string;
  /** Version before the recorded change. */
  readonly version: number;
  /** Start of the range in that version. */
  readonly from: number;
  /** End of the range in that version. */
  readonly to: number;
}

/** Where a record's anchor is in the current document. */
export type LocatedTarget =
  | { readonly status: "exact" | "approximate"; readonly from: number; readonly to: number }
  | { readonly status: "deleted"; readonly from: number; readonly to: number }
  | { readonly status: "unavailable" };

/** What a derivation produced. */
export interface Derivation {
  /** Finished records, by first version. */
  readonly events: readonly PendingActivityEvent[];
  /** Every version up to this one belongs to a finished record (R20). */
  readonly watermark: number;
}

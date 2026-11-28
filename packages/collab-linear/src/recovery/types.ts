import type { RecoveryBranch } from "../client/types";
import type { Clock } from "../protocol/types";

/** Which document and client incarnation a draft belongs to (proposal 7). */
export interface DraftKey {
  /** Document id. */
  readonly document: string;
  /** Client id of the page load. */
  readonly client: string;
}

/** The base of an active log: a document snapshot at a room version. */
export interface DraftBase {
  /** Document JSON. */
  readonly doc: unknown;
  /** Room version the client had confirmed when the snapshot was taken. */
  readonly version: number;
  /** Storage generation. */
  readonly generation: string | null;
  /** Number of logged changes the snapshot already contains. */
  readonly through: number;
}

/** One document change the editor applied, relative to the previous editor document. */
export interface DraftChange {
  /** Position in the log, from 0. */
  readonly index: number;
  /** Whether the change was local editing or the room's (remote changes, corrections, resets). */
  readonly source: "local" | "remote";
  /** Editor steps in JSON form. */
  readonly steps: readonly unknown[];
}

/** A kept recovery branch, with what restores and identifies it. */
export interface StoredBranch {
  /** Branch id. */
  readonly id: string;
  /** Document id. */
  readonly document: string;
  /** Why the work was dropped. */
  readonly cause: RecoveryBranch["cause"];
  /** Reason code, for a rejection. */
  readonly reason?: string | undefined;
  /** Unconfirmed changes it holds. */
  readonly changes: number;
  /** The whole local document, restorable without the server. */
  readonly doc: unknown;
  /** When it was kept, epoch milliseconds. */
  readonly at: number;
}

/** Persistent draft storage: the active log and the recovery branches have separate lifetimes. */
export interface DraftStore {
  /** @param key - Draft. @param base - New base; changes up to `base.through` may be dropped. @returns Completion once durable. */
  writeBase(key: DraftKey, base: DraftBase): Promise<void>;
  /** @param key - Draft. @param changes - Changes after the stored ones, in order. @returns Completion once durable. */
  appendChanges(key: DraftKey, changes: readonly DraftChange[]): Promise<void>;
  /** @param key - Draft. @returns The base and the changes after it, or null when no log exists. */
  readLog(key: DraftKey): Promise<{ readonly base: DraftBase; readonly changes: readonly DraftChange[] } | null>;
  /** @param key - Draft whose active log ends. @returns Completion. */
  clearLog(key: DraftKey): Promise<void>;
  /** @param branch - Branch to keep until the user handles it. @returns Completion once durable. */
  saveBranch(branch: StoredBranch): Promise<void>;
  /** @param document - Document id. @returns Its kept branches, oldest first. */
  listBranches(document: string): Promise<readonly StoredBranch[]>;
  /** @param id - Branch the user opened, exported or discarded. @returns Completion. */
  deleteBranch(id: string): Promise<void>;
  /** @param document - Document id. @returns Active logs of earlier page loads of the document. */
  listLogs(document: string): Promise<readonly DraftKey[]>;
}

/** Whether what the editor shows is stored. */
export type DraftStatus = "saved" | "unsaved" | "failing";

/** Options of an active recovery log. */
export interface RecoveryLogOptions {
  /** Storage. */
  readonly store: DraftStore;
  /** Document and client. */
  readonly key: DraftKey;
  /** Timers. */
  readonly clock?: Clock | undefined;
  /** Longest time a change waits to be written; default 1 s. */
  readonly flushMs?: number | undefined;
  /** Shortest time between base snapshots; default 30 s. */
  readonly snapshotMs?: number | undefined;
  /** Time storage may keep failing before the status asks the user to export; default 30 s. */
  readonly failingMs?: number | undefined;
  /** Runs work when the page is idle; `requestIdleCallback` in browsers, a timer otherwise. */
  readonly idle?: ((run: () => void) => void) | undefined;
  /** @param status - New storage status; the host shows "unsaved" and never claims "saved" on failure. */
  readonly status?: ((status: DraftStatus) => void) | undefined;
  /** @returns A new branch id; uuid v4 by default. */
  readonly id?: (() => string) | undefined;
}

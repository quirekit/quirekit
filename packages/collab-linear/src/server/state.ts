import type { Node } from "@quirekit/pm-model";
import { Authority } from "../authority/authority";
import type { Evaluation } from "../authority/types";
import { decodeEntry } from "../protocol/entries";
import { chainStart, newGeneration } from "../protocol/hash";
import { plainJson } from "../protocol/json";
import type { WireEntry } from "../protocol/types";
import { ChainWindow } from "./catchup";
import type { LinearRoomOptions, LinearSnapshot, StoredEntry } from "./types";

/**
 * What a room holds for one generation: the authority, the hash window, and
 * the last stored snapshot. A whole replacement of the document builds a new
 * state under a new generation.
 */
export class RoomState {
  /**
   * @param generation - Storage generation.
   * @param authority - Authority from the first retained version on.
   * @param window - Hashes and times from the same version on.
   * @param snapshot - Last stored snapshot: version, document and when it was taken.
   */
  constructor(readonly generation: string, readonly authority: Authority, readonly window: ChainWindow,
    public snapshot: { readonly version: number; readonly doc: Node; readonly at: number }) {}

  /**
   * Restores a state from storage: the earliest retained snapshot and every entry after it.
   *
   * @param options - Room configuration.
   * @param now - Current time.
   * @returns State at the stored version, and the stored entries after its base.
   */
  static async load(options: LinearRoomOptions, now: number): Promise<{ readonly state: RoomState; readonly entries: readonly StoredEntry[] }> {
    const { snapshot, entries } = await options.store.load();
    return { state: RoomState.from(options, snapshot, entries, now), entries };
  }

  /**
   * Builds a state from a snapshot and the entries after it.
   *
   * @param options - Room configuration.
   * @param snapshot - Snapshot.
   * @param entries - Stored entries after it.
   * @param now - Current time.
   * @returns State.
   */
  static from(options: LinearRoomOptions, snapshot: LinearSnapshot, entries: readonly (WireEntry & { readonly acceptedAt?: number })[], now: number): RoomState {
    const doc = options.schema.nodeFromJSON(snapshot.doc);
    const authority = new Authority(options.schema, doc, options.records === undefined ? options.authority : { ...options.authority, records: true }, snapshot.version);
    const decoded = entries.map(decodeEntry);
    authority.replay(decoded);
    const window = new ChainWindow(snapshot.version, snapshot.hash, snapshot.at ?? now);
    const chained = window.chain(decoded);
    if ((chained.at(-1)?.hash ?? snapshot.hash) !== (entries.at(-1)?.hash ?? snapshot.hash)) throw new Error("Stored hash chain differs");
    window.append(chained.map((entry, index) => ({ hash: entry.hash, acceptedAt: entries[index]!.acceptedAt ?? now })));
    return new RoomState(snapshot.generation, authority, window, { version: snapshot.version, doc, at: snapshot.at ?? now });
  }

  /**
   * Stores a whole replacement of the document under a new generation (R16).
   *
   * @param options - Room configuration.
   * @param doc - New document JSON.
   * @param at - Current time.
   * @returns State of the new generation, once stored.
   */
  static async replace(options: LinearRoomOptions, doc: unknown, at: number): Promise<RoomState> {
    const generation = newGeneration();
    const snapshot = { generation, version: 0, hash: chainStart(generation), doc: plainJson(doc), at };
    await options.store.replace(snapshot);
    return RoomState.from(options, snapshot, [], at);
  }

  /** @returns Current version. */
  get version(): number { return this.authority.version; }

  /** @returns Hash at the current version. */
  get hash(): string { return this.window.hash; }

  /** @param version - Client version. @param hash - Client hash at it. @returns Entries it lacks, or null when it needs a snapshot. */
  since(version: number, hash: string | null): WireEntry[] | null {
    return this.window.since(version, hash, (from) => this.authority.since(from));
  }

  /** @param evaluation - Evaluated submission, written durably. @param wire - Its chained entries. @param at - Acceptance time. */
  commit(evaluation: Evaluation, wire: readonly WireEntry[], at: number): void {
    this.authority.commit(evaluation);
    this.window.append(wire, at);
  }

  /** @param version - First version still served after a trim. */
  trim(version: number): void {
    this.authority.trim(version);
    this.window.trim(version);
  }
}

import { canonical } from "@quirekit/collab-service";
import type { Node } from "@quirekit/pm-model";
import { systemClock } from "../protocol/clock";
import type { ClientMessage, Clock } from "../protocol/types";
import { isEmptyDelta } from "../delta/builder";
import { diffDocuments } from "../diff/docs";
import { encodeWire } from "../wire/codec";
import { RoomAuthors } from "./authors";
import { submitFor } from "./behalf";
import { maintain } from "./maintenance";
import { RoomPeers } from "./peers";
import { FairQueue } from "./queue";
import { RoomRecorder } from "../records/recorder";
import { RoomState } from "./state";
import { RoomSubmissions } from "./submissions";
import { welcomeFor } from "./welcome";
import type { LinearActor, LinearPeer, LinearRoomOptions, RoomEdit, RoomEditResult, RoomMessage, StoredEntry } from "./types";

/** Hears of a commit. */
type CommitListener = (version: number, entries: readonly StoredEntry[]) => void;
type Hello = Extract<ClientMessage, { type: "hello" }>;
type Submit = Extract<ClientMessage, { type: "submit" }>;
type Pull = Extract<ClientMessage, { type: "pull" }>;
type Presence = Extract<ClientMessage, { type: "presence" }>;

/**
 * One document's room for route C: a serial fair queue in front of the
 * authority. Every submission is evaluated, written with its receipt, and only
 * then committed and broadcast (R11); repeats of an attempt get the stored
 * receipt (R2); a hello waits for the executing item and replaces the
 * connection's queued work (R6).
 */
export class LinearRoom {
  private readonly peers: RoomPeers;
  private readonly queue: FairQueue;
  private readonly submissions: RoomSubmissions;
  private readonly clock: Clock;
  private retired = false;
  private readonly recorder: RoomRecorder | undefined;
  private readonly changed = new RoomAuthors();
  private readonly committedListeners: CommitListener[] = [];

  /** @param options - Schema, storage, compatibility and budgets. @param state - State loaded from storage. */
  private constructor(private readonly options: LinearRoomOptions, private state: RoomState) {
    this.queue = new FairQueue(options.maxQueue ?? 256, options.maxQueueBytes ?? 16 * 1024 * 1024);
    this.clock = options.clock ?? systemClock;
    this.peers = new RoomPeers(() => this.state.generation, () => this.clock.now());
    this.recorder = options.records === undefined ? undefined : new RoomRecorder(options.records, options.store, this.clock);
    this.submissions = new RoomSubmissions({ options, queue: this.queue, peers: this.peers, state: () => this.state, closed: () => this.retired,
      close: (reason) => this.close(reason), now: () => this.now(), committed: async (state, entries, first, now) => {
        this.recorder?.committed(entries, first);
        this.changed.add(entries, state.version - entries.length + 1);
        for (const listener of this.committedListeners) listener(state.version, entries);
        await maintain(state, this.options, now, false, this.recorder?.watermark);
      } });
  }

  /** @param options - Room configuration. @returns Room loaded from storage. */
  static async open(options: LinearRoomOptions): Promise<LinearRoom> {
    const loaded = await RoomState.load(options, (options.now ?? (options.clock ?? systemClock).now)());
    const room = new LinearRoom(options, loaded.state);
    room.changed.add(loaded.entries, loaded.state.window.first + 1);
    await room.recorder?.load(loaded.state.generation, loaded.entries, loaded.state.window.first + 1);
    return room;
  }

  /** @returns Storage generation. */
  get generation(): string { return this.state.generation; }

  /** @returns Current version. */
  get version(): number { return this.state.version; }

  /** @returns Current document. */
  get doc() { return this.state.authority.doc; }

  /** @returns First version whose following entries the room still serves. */
  get first(): number { return this.state.window.first; }

  /**
   * @param version - Version of the current generation.
   * @returns Everyone who changed the document after it, as far back as the log reaches.
   */
  authorsSince(version: number): readonly Pick<LinearActor, "id" | "name">[] {
    return this.changed.since(version).map(({ id, name }) => ({ id, name: name ?? id }));
  }

  /** @param peer - Connection. @param message - Its hello; answered with a welcome after the barrier. */
  hello(peer: LinearPeer, message: Hello): void {
    if (canonical(message.compat) !== canonical(this.options.compat)) { this.send(peer, { type: "welcome", request: message.request, version: this.version, hash: this.state.hash, refused: "incompatible" }); return; }
    this.queue.hello({ client: peer.client, bytes: 0, run: async () => {
      if (this.retired) return;
      const welcome = await welcomeFor(this.state, this.options.store, peer.client, message);
      if (welcome.joins) { this.peers.add(peer); this.recorder?.joined({ id: peer.actor.id, name: peer.actor.name, trust: "verified" }, peer.client); }
      this.send(peer, welcome.message);
    } });
  }

  /** @param peer - Connection. @param message - Submission. @returns Completion once queued or answered. */
  submit(peer: LinearPeer, message: Submit): Promise<void> { return this.submissions.submit(peer, message); }

  /** @param peer - Connection. @param message - Pull for entries or a snapshot. */
  pull(peer: LinearPeer, message: Pull): void {
    const state = this.state;
    const entries = message.version < 0 ? null : state.since(message.version, state.window.hashAt(message.version) ?? null);
    if (entries === null) this.send(peer, { type: "snapshot", request: message.request, doc: state.authority.doc.toJSON(), version: state.version, hash: state.hash });
    else this.send(peer, { type: "entries", start: message.version, entries, request: message.request });
  }

  /** @param peer - Closed connection. */
  leave(peer: LinearPeer): void { if (this.peers.has(peer)) this.recorder?.left(peer.actor.id, peer.client); this.peers.leave(peer); }

  /** @param peer - Sender. @param message - Caret. */
  presence(peer: LinearPeer, message: Presence): void { this.peers.presence(peer, message); }

  /** @param peer - Member whose caret the others drop; it stays in the room. */
  away(peer: LinearPeer): void { this.peers.away(peer); }

  /**
   * Announces a drain (R19): clients send what they hold and reload; the room
   * keeps accepting submissions until the deadline, then closes them.
   *
   * @param ms - Time clients get; default 60 s.
   * @returns Completion once every connection is closed.
   */
  drain(ms = 60_000): Promise<void> { return this.peers.drain(this.clock, ms); }

  /**
   * Replaces the whole document under a new generation (R16), as an import or
   * a version restore does. Queued submissions are dropped, and every client
   * reconnects and resets to the new document.
   *
   * @param doc - New document JSON.
   * @param reason - Close reason clients see, such as `version-restored`.
   * @returns The new generation, once stored.
   */
  replace(doc: unknown, reason = "generation"): Promise<string> {
    return new Promise((resolve, reject) => this.queue.barrier({ client: "", bytes: 0, run: async () => {
      try { this.state = await RoomState.replace(this.options, doc, this.now()); } catch (error) { reject(error); return; }
      this.recorder?.replaced(this.state.generation);
      this.changed.clear();
      this.peers.close(reason);
      resolve(this.state.generation);
    } }));
  }

  /**
   * Runs work alone in the room's queue, after the executing submission and
   * before queued ones, on the document at one version.
   *
   * @param work - Reads the generation, version and document.
   * @returns Its result.
   */
  exclusive<T>(work: (room: { readonly generation: string; readonly version: number; readonly doc: Node }) => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => this.queue.barrier({ client: "", bytes: 0, keep: true,
      run: () => work({ generation: this.state.generation, version: this.state.version, doc: this.state.authority.doc }).then(resolve, reject) }));
  }

  /**
   * Makes a change on a member's behalf, such as one they asked an assistant or a button on the server for: it goes
   * through the same checks as a submission, reaches every member, and is a step of the undo history on that member's
   * pages, when they pass the member's `actor` to `EditorHost`.
   *
   * @param edit - Who it is for and the document before and after.
   * @returns Whether the room took it.
   * @throws When the change could not be stored; nothing changed.
   */
  edit(edit: RoomEdit): Promise<RoomEditResult> {
    const delta = diffDocuments(this.options.schema, edit.base.doc, edit.doc);
    return this.exclusive(async ({ generation, version }) => {
      if (this.retired) return { accepted: false, version, reason: "closed" };
      if (generation !== edit.base.generation) return { accepted: false, version, reason: "generation" };
      if (isEmptyDelta(delta)) return { accepted: true, version };
      return submitFor(this.submissions, edit, encodeWire(delta), () => this.version);
    });
  }

  /** @param force - Snapshot now, as before unloading. @returns Completion of the snapshot and trim (R12). */
  compact(force = false): Promise<void> { return this.exclusive(() => maintain(this.state, this.options, this.now(), force, this.recorder?.watermark)); }

  /** @param listener - Called after each commit that accepted entries, with the new version and the entries. */
  onCommit(listener: CommitListener): void { this.committedListeners.push(listener); }

  /** @returns Whether the room stopped. */
  get closed(): boolean { return this.retired; }

  /** @returns Submissions queued or executing; a room with none holds nothing unwritten (R16). */
  get pending(): number { return this.queue.pending; }

  /** @param reason - Why the room stops: fenced by a new owner, or unloaded; every connection closes and reconnects. */
  close(reason: string): void {
    if (this.retired) return; this.retired = true;
    this.peers.close(reason);
  }

  /** @returns Record time. */
  private now(): number { return (this.options.now ?? this.clock.now)(); }

  /** @param peer - Recipient. @param message - Message without the generation. */
  private send(peer: LinearPeer, message: RoomMessage): void { this.peers.send(peer, message); }
}

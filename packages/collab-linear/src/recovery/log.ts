import type { Node, Schema } from "@quirekit/pm-model";
import type { Transaction } from "@quirekit/pm-state";
import { v4 as uuidv4 } from "uuid";
import type { RecoveryBranch } from "../client/types";
import { systemClock, Timer } from "../protocol/clock";
import { jsonDocument, plainJson } from "../protocol/json";
import type { Clock } from "../protocol/types";
import { replayDraft, serializeInSlices } from "./snapshot";
import type { DraftChange, DraftKey, DraftStatus, DraftStore, RecoveryLogOptions } from "./types";

/**
 * The active recovery log of one page load (proposal 7, D8): a base snapshot
 * and every document change the editor applied after it, written at most
 * `flushMs` after the first unsaved change however fast the typing. A new
 * base is serialized in idle slices at most every `snapshotMs`, and then the
 * changes it contains are dropped. Recovery branches are stored apart and
 * outlive the log.
 */
export class RecoveryLog {
  private readonly store: DraftStore;
  private readonly key: DraftKey;
  private readonly clock: Clock;
  private readonly flushTimer: Timer;
  private readonly unsaved: DraftChange[] = [];
  private next = 0;
  private doc: Node | null = null;
  private version = 0;
  private generation: string | null = null;
  private writing: Promise<void> = Promise.resolve();
  private lastBase = Number.NEGATIVE_INFINITY;
  private basing = false;
  private failingSince: number | null = null;
  private current: DraftStatus = "saved";

  /** @param options - Storage, key, timers and status callback. */
  constructor(private readonly options: RecoveryLogOptions) {
    this.store = options.store; this.key = options.key;
    this.clock = options.clock ?? systemClock;
    this.flushTimer = new Timer(this.clock);
  }

  /** @returns Storage status. */
  get status(): DraftStatus { return this.current; }

  /** @param doc - Editor document when the log starts. @param version - Confirmed room version. @param generation - Room generation. @returns Completion once the base is stored. */
  async start(doc: Node, version: number, generation: string | null): Promise<void> {
    this.doc = doc; this.version = version; this.generation = generation;
    this.lastBase = this.clock.now();
    await this.guard(() => this.store.writeBase(this.key, { doc: jsonDocument(doc), version, generation, through: 0 }));
  }

  /** @param version - Room version the client confirmed. @param generation - Its generation; recorded with the next base. */
  confirmed(version: number, generation: string | null): void { this.version = version; this.generation = generation; }

  /** @param transaction - Editor transaction. @param source - Local editing, or the room's changes applied by the client. */
  record(transaction: Transaction, source: DraftChange["source"]): void {
    if (!transaction.docChanged) return;
    this.unsaved.push({ index: this.next++, source, steps: transaction.steps.map((step) => plainJson(step.toJSON())) });
    this.doc = transaction.doc;
    this.setStatus(this.failingSince === null ? "unsaved" : this.current);
    // Bounded, not debounced: continuous typing cannot postpone the write past the limit.
    if (!this.flushTimer.armed) this.flushTimer.set(this.options.flushMs ?? 1_000, () => void this.flush());
    if (!this.basing && this.clock.now() - this.lastBase >= (this.options.snapshotMs ?? 30_000)) void this.rebase();
  }

  /** @param branch - Work the client or session dropped. @returns Completion once the branch is stored. */
  async branch(branch: RecoveryBranch): Promise<void> {
    await this.guard(() => this.store.saveBranch({ id: (this.options.id ?? uuidv4)(), document: this.key.document, cause: branch.cause,
      ...(branch.reason === undefined ? {} : { reason: branch.reason }), changes: branch.changes, doc: jsonDocument(branch.doc), at: this.clock.now() }));
  }

  /** @returns Completion once every recorded change is stored. */
  async flush(): Promise<void> {
    this.flushTimer.clear();
    const batch = this.unsaved.splice(0);
    if (batch.length === 0) return this.writing;
    this.writing = this.writing.then(async () => {
      const ok = await this.guard(() => this.store.appendChanges(this.key, batch));
      if (ok) return;
      // Kept for the next try; the editor shows "unsaved" meanwhile.
      this.unsaved.unshift(...batch);
      if (!this.flushTimer.armed) this.flushTimer.set(this.options.flushMs ?? 1_000, () => void this.flush());
    });
    await this.writing;
    if (this.unsaved.length === 0 && this.failingSince === null) this.setStatus("saved");
  }

  /** @param clean - Whether the session ended with nothing unconfirmed; only then is the log removed. @returns Completion. */
  async end(clean: boolean): Promise<void> {
    await this.flush();
    if (clean) await this.guard(() => this.store.clearLog(this.key));
  }

  /**
   * Restores what an earlier page load's log describes.
   *
   * @param store - Storage.
   * @param key - That load's draft.
   * @param schema - Editor schema.
   * @returns The document as that editor last showed it, with its version and generation, or null.
   */
  static async restore(store: DraftStore, key: DraftKey, schema: Schema): Promise<{ readonly doc: Node; readonly version: number; readonly generation: string | null } | null> {
    const log = await store.readLog(key);
    if (log === null) return null;
    return { doc: replayDraft(schema, log.base, log.changes), version: log.base.version, generation: log.base.generation };
  }

  /** Writes a new base in idle slices and drops the changes it contains. */
  private async rebase(): Promise<void> {
    if (this.doc === null) return;
    this.basing = true; this.lastBase = this.clock.now();
    const doc = this.doc, through = this.next, version = this.version, generation = this.generation;
    try {
      const json = await serializeInSlices(doc, this.options.idle ?? ((run) => this.clock.setTimeout(run, 0)));
      await this.flush();
      if (!await this.guard(() => this.store.writeBase(this.key, { doc: json, version, generation, through }))) return;
      // The base holds every change before `through`, including any whose own write failed.
      const kept = this.unsaved.filter((change) => change.index >= through);
      this.unsaved.splice(0, this.unsaved.length, ...kept);
      if (kept.length === 0) { this.flushTimer.clear(); this.setStatus("saved"); }
    } finally { this.basing = false; }
  }

  /** @param write - Storage operation. @returns Whether it succeeded; failures move the status to unsaved, then failing. */
  private async guard(write: () => Promise<void>): Promise<boolean> {
    try {
      await write();
      this.failingSince = null;
      return true;
    } catch {
      this.failingSince ??= this.clock.now();
      this.setStatus(this.clock.now() - this.failingSince >= (this.options.failingMs ?? 30_000) ? "failing" : "unsaved");
      return false;
    }
  }

  /** @param status - New status, reported when it changes. */
  private setStatus(status: DraftStatus): void {
    if (status === this.current) return;
    this.current = status;
    this.options.status?.(status);
  }
}

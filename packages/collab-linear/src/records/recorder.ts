import type { ActivityActor, PendingActivityEvent } from "@quirekit/edit-history";
import { createSessionTracker } from "@quirekit/edit-history/writer";
import { v4 as uuidv4 } from "uuid";
import { Timer } from "../protocol/clock";
import type { Clock } from "../protocol/types";
import type { LinearStore, StoredEntry } from "../server/types";
import { deriveActivities } from "./derive";
import type { RecordedEntry, RoomRecordsOptions } from "./types";

/**
 * Writes a room's collaboration records off the document's critical path
 * (R20): entries after the record watermark are kept, derived into records
 * after each commit, and appended to the host's activity store; only then
 * does the watermark move and get stored. A failed append is retried and
 * never blocks editing; a restart derives the same records again from the
 * stored entries, and the store drops the repeats by operation id.
 */
export class RoomRecorder {
  private pending: RecordedEntry[] = [];
  private generation = "";
  private mark = 0;
  private running = false;
  private again = false;
  private readonly timer: Timer;
  private readonly sessions;

  /** @param options - Activity store and record rules. @param linear - Document storage, which keeps the watermark. @param clock - Timers. */
  constructor(private readonly options: RoomRecordsOptions, private readonly linear: LinearStore, private readonly clock: Clock) {
    this.timer = new Timer(clock);
    this.sessions = createSessionTracker({ graceMs: options.sessionGraceMs ?? 60_000, emit: (kind, actor, at) => this.notice(kind, actor, at),
      clock: { now: () => clock.now(), schedule: (run, ms) => { const handle = clock.setTimeout(run, ms); return () => clock.clearTimeout(handle); } } });
  }

  /** @returns Record watermark. */
  get watermark(): number { return this.mark; }

  /**
   * @param generation - Generation of the loaded document.
   * @param entries - Stored entries after the base snapshot.
   * @param first - Version of the first of them.
   * @returns Completion once the stored watermark is read and the records after it are scheduled.
   */
  async load(generation: string, entries: readonly StoredEntry[], first: number): Promise<void> {
    this.generation = generation;
    this.mark = await this.linear.recordWatermark();
    this.pending = entries.map((entry, index) => recorded(entry, first + index)).filter((entry) => entry.version > this.mark);
    this.schedule(0);
  }

  /** @param entries - Entries just committed. @param first - Version of the first. */
  committed(entries: readonly StoredEntry[], first: number): void {
    this.pending.push(...entries.map((entry, index) => recorded(entry, first + index)));
    this.schedule(0);
  }

  /** @param generation - Generation after a whole replacement; its records start over. */
  replaced(generation: string): void {
    this.generation = generation; this.mark = 0; this.pending = [];
  }

  /** @param actor - Actor of a new connection. @param connection - Connection key. */
  joined(actor: ActivityActor, connection: string): void { this.sessions.connect(actor, connection); }

  /** @param actor - Actor of a closed connection. @param connection - Connection key. */
  left(actor: string, connection: string): void { this.sessions.disconnect(actor, connection); }

  /** @param ms - Delay before the next derivation. */
  private schedule(ms: number): void {
    if (this.running) { this.again = true; return; }
    if (!this.timer.armed) this.timer.set(ms, () => void this.run());
  }

  /** Derives and appends finished records, then stores the new watermark. */
  private async run(): Promise<void> {
    this.running = true; this.again = false;
    const generation = this.generation;
    const derived = deriveActivities(this.pending, { documentId: this.options.documentId, generation, now: this.clock.now(), classify: this.options.classify, mergeMs: this.options.mergeMs });
    let delay = this.pending.length > 0 && derived.watermark < this.pending.at(-1)!.version ? (this.options.mergeMs ?? 3_000) + 1 : -1;
    try {
      if (derived.events.length > 0) await this.options.store.append(derived.events);
      if (generation === this.generation && derived.watermark > this.mark) {
        this.mark = derived.watermark;
        this.pending = this.pending.filter((entry) => entry.version > this.mark);
        await this.linear.setRecordWatermark(generation, this.mark);
      }
    } catch {
      delay = this.options.retryMs ?? 5_000;
    } finally {
      this.running = false;
    }
    if (this.again) this.schedule(0);
    else if (delay >= 0) this.schedule(delay);
  }

  /** @param kind - Session notice. @param actor - Actor. @param at - When. */
  private notice(kind: "session.join" | "session.leave", actor: ActivityActor, at: number): void {
    const event: PendingActivityEvent = { documentId: this.options.documentId, epoch: this.generation, operationId: uuidv4(), actor, source: "system", kind, kindVersion: 1, facts: {}, occurredAt: new Date(at).toISOString() };
    void this.options.store.append([event]).catch(() => undefined);
  }
}

/** @param entry - Stored entry. @param version - Its version. @returns Entry as derivation reads it. */
function recorded(entry: StoredEntry, version: number): RecordedEntry {
  return { version, client: entry.client, delta: entry.delta, ...(entry.repair === undefined ? {} : { repair: entry.repair }), actor: entry.actor,
    ...(entry.actorName === undefined ? {} : { actorName: entry.actorName }), acceptedAt: entry.acceptedAt,
    ...(entry.activity === undefined ? {} : { activity: entry.activity }), ...(entry.facts === undefined ? {} : { facts: entry.facts }) };
}

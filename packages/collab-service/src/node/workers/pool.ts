import { v4 as uuidv4 } from "uuid";
import { workerLimits } from "./limits";
import { WorkerShard } from "./shard";
import type { PooledRoom, WorkerCloseReport, WorkerEvent, WorkerPoolMetrics, WorkerRoomOpener, WorkerShardOptions } from "./types";

/** Private same-document open coalescing and stable shard ownership. */
interface PoolEntry<H, R> {
  /** Stable shard slot, preserved while opening. */
  readonly index: number;
  /** Opening/live owner shared by concurrent authorized callers. */
  readonly ready: Promise<H>;
  /** Completed owner, absent until the open reply arrives. */
  room?: R;
}

/** Fixed local shard pool; durable owner election/routing/persistence remain explicit host responsibilities. */
export class WorkerPool<M extends string, E extends WorkerEvent, H, R extends PooledRoom> {
  private readonly shards: (WorkerShard<M, E> | undefined)[];
  private readonly entries = new Map<string, PoolEntry<H, R>>();
  private readonly limits;
  private retired = 0;
  private stopped = false;
  private closing?: Promise<WorkerCloseReport>;

  /**
   * @param options - Trusted compiled worker bootstrap and finite resource policy.
   * @param open - Opens and wraps one room incarnation.
   * @param extra - Additional bootstrap fields for the synchronization unit.
   */
  constructor(private readonly options: WorkerShardOptions, private readonly open: WorkerRoomOpener<M, E, H, R>, private readonly extra: object = {}) {
    const count = options.size ?? 2;
    if (!Number.isSafeInteger(count) || count < 1 || count > 32 || options.entry.protocol !== "file:") throw new Error("Invalid worker pool bootstrap");
    this.limits = workerLimits(options); this.shards = Array.from({ length: count });
  }

  /** @returns Small current pool quantities without document/configuration serialization. */
  get metrics(): WorkerPoolMetrics {
    const shards = this.shards.filter((value): value is WorkerShard<M, E> => !!value && !value.stopped);
    return { workers: shards.length, rooms: this.entries.size, pending: shards.reduce((sum, shard) => sum + shard.pending, 0),
      pendingBytes: shards.reduce((sum, shard) => sum + shard.pendingBytes, 0), retiredWorkers: this.retired };
  }

  /** @param documentId - Already authorized host namespace. @returns Same canonical owner for concurrent opens, without loading a schema in the parent. */
  async openRoom(documentId: string): Promise<H> {
    if (this.stopped) throw new Error("Worker pool stopped");
    if (typeof documentId !== "string" || !documentId.trim() || documentId.length > 200) throw new Error("Invalid worker document ID");
    const previous = this.entries.get(documentId);
    if (previous && !previous.room?.state.stopped) return previous.ready;
    if (previous) {
      await previous.room?.drain();
      if (this.entries.get(documentId) !== previous) return this.openRoom(documentId);
      this.entries.delete(documentId);
    }
    if (this.stopped) throw new Error("Worker pool stopped");
    if (this.entries.size >= this.limits.rooms) throw new Error("Worker room admission unavailable");
    const counts = this.shards.map((_value, index) => [...this.entries.values()].filter(entry => entry.index === index).length);
    const index = counts.indexOf(Math.min(...counts)), id = uuidv4();
    let entry: PoolEntry<H, R>;
    const ready = this.shard(index).then(async shard => {
      const opened = await this.open(shard, id, documentId, () => {
        if (this.entries.get(documentId) === entry) this.entries.delete(documentId);
      }); entry.room = opened.room;
      if (this.stopped) { opened.room.fail(); throw new Error("Worker pool stopped"); }
      return opened.hosted;
    }).catch(error => { if (this.entries.get(documentId) === entry) this.entries.delete(documentId); throw error; });
    entry = { index, ready }; this.entries.set(documentId, entry); return ready;
  }

  /** @returns Idempotent completed/forced shutdown report, with captured writes drained before normal acknowledgement. */
  close(): Promise<WorkerCloseReport> {
    if (this.closing) return this.closing; this.stopped = true;
    for (const entry of this.entries.values()) entry.room?.destroy();
    this.closing = Promise.all(this.shards.filter((value): value is WorkerShard<M, E> => !!value).map(shard => shard.shutdown())).then(results => {
      this.entries.clear(); return { drained: results.filter(Boolean).length, forced: results.filter(value => !value).length };
    });
    return this.closing;
  }

  /** @returns Shutdown report after immediate forced retirement; original exact attempts remain recoverable in durable storage. */
  abort(): Promise<WorkerCloseReport> {
    this.stopped = true;
    for (const shard of this.shards) if (shard && !shard.stopped) void shard.terminate().catch(() => undefined);
    return this.close();
  }

  /** @param index - Stable shard slot. @returns New incarnation only after any retired worker has terminated. */
  private async shard(index: number): Promise<WorkerShard<M, E>> {
    const previous = this.shards[index];
    if (previous?.stopped) await previous.termination;
    if (this.stopped) throw new Error("Worker pool stopped");
    const current = this.shards[index]; if (current && !current.stopped) return current;
    const shard = new WorkerShard<M, E>(this.options, this.limits, () => {
      this.retired += 1;
      for (const [key, entry] of this.entries) if (entry.index === index) this.entries.delete(key);
    }, this.extra);
    this.shards[index] = shard; return shard;
  }
}

/** One unit of room work: a submission, or a hello acting as a barrier. */
export interface QueuedWork {
  /** Client the work belongs to. */
  readonly client: string;
  /** Attempt id for submissions; absent for a hello. */
  readonly attempt?: string | undefined;
  /** Serialized bytes counted against the queue budget. */
  readonly bytes: number;
  /** @param position - New 1-based position in the queue. */
  readonly moved?: ((position: number) => void) | undefined;
  /** For a room-wide barrier: keep the queued work instead of dropping it. */
  readonly keep?: boolean | undefined;
  /** Dropped before running, because a newer hello replaced the connection. */
  readonly dropped?: (() => void) | undefined;
  /** @returns Completion of the work; the next item starts after it. */
  readonly run: () => Promise<void>;
}

/**
 * Serial room queue with fair rotation between clients (R9): a client's next
 * submission goes after the submissions other clients already queued. A hello
 * runs as soon as the executing item finishes, after dropping the queued work
 * of the connection it replaces (R6).
 */
export class FairQueue {
  private readonly items: QueuedWork[] = [];
  private bytes = 0;
  private running = false;

  /** @param maxItems - Queued item limit. @param maxBytes - Queued byte limit. */
  constructor(private readonly maxItems: number, private readonly maxBytes: number) {}

  /** @returns Queued items, excluding the running one. */
  get size(): number { return this.items.length; }

  /** @returns Queued items and the running one. */
  get pending(): number { return this.items.length + (this.running ? 1 : 0); }

  /** @param work - Submission. @returns Whether the queue admitted it; false means busy. */
  submit(work: QueuedWork): boolean {
    if (this.items.length >= this.maxItems || this.bytes + work.bytes > this.maxBytes) return false;
    // Rounds per client: the n-th queued item of a client goes before every client's (n+1)-th.
    const round = this.items.filter((item) => item.client === work.client).length;
    const seen = new Map<string, number>();
    let at = this.items.length;
    for (let index = 0; index < this.items.length; index++) {
      const item = this.items[index]!, itemRound = seen.get(item.client) ?? 0;
      seen.set(item.client, itemRound + 1);
      if (itemRound > round) { at = index; break; }
    }
    this.items.splice(at, 0, work); this.bytes += work.bytes;
    this.notify(at);
    this.pump();
    return true;
  }

  /** @param work - Hello barrier for a client. */
  hello(work: QueuedWork): void {
    for (let index = this.items.length - 1; index >= 0; index--) {
      const item = this.items[index]!;
      if (item.client !== work.client) continue;
      this.items.splice(index, 1); this.bytes -= item.bytes; item.dropped?.();
    }
    this.items.unshift(work); this.bytes += work.bytes;
    this.notify(0);
    this.pump();
  }

  /**
   * Runs room-wide work as soon as the executing item finishes: a document
   * replacement drops every queued item, maintenance keeps them.
   *
   * @param work - Barrier work.
   */
  barrier(work: QueuedWork): void {
    if (work.keep !== true) for (const item of this.items.splice(0)) { this.bytes -= item.bytes; item.dropped?.(); }
    this.items.unshift(work); this.bytes += work.bytes;
    this.notify(0);
    this.pump();
  }

  /** @param from - First index whose position changed. */
  private notify(from: number): void {
    for (let index = from; index < this.items.length; index++) this.items[index]!.moved?.(index + 1);
  }

  /** Runs items one at a time. */
  private pump(): void {
    if (this.running) return;
    const work = this.items.shift();
    if (work === undefined) return;
    this.bytes -= work.bytes; this.running = true;
    this.notify(0);
    void work.run().catch(() => undefined).finally(() => { this.running = false; this.pump(); });
  }
}

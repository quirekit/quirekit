import type { RegistryEntry, RegistryHosted, RoomRegistryOptions } from "./types";

/** Bounded single-process document ownership with explicit borrowed lifetimes. */
export class RoomRegistry<H extends RegistryHosted> {
  private readonly entries = new Map<string, RegistryEntry<H>>();
  private readonly now;
  private readonly limit;
  private readonly idle;
  private stopped = false;

  /** @param options - Host room factory and explicit cache policy. */
  constructor(private readonly options: RoomRegistryOptions<H>) {
    this.now = options.now ?? Date.now; this.limit = options.maxRooms ?? 100; this.idle = options.idleMs ?? 60_000;
    if ([this.limit, this.idle].some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error("Invalid registry limits");
  }

  /** @returns Number of live/opening room entries. */
  get size(): number { return this.entries.size; }

  /** @param documentId - Host namespace, not a filesystem path. @returns Borrowed verified room; release its pin on every completion path. */
  async acquire(documentId: string): Promise<H & { release(): void }> {
    if (this.stopped) throw new Error("Registry stopped");
    if (typeof documentId !== "string" || !documentId.trim() || documentId.length > 200) throw new Error("Invalid document ID");
    this.sweep();
    let entry = this.entries.get(documentId);
    if (entry?.value?.room.state.stopped) { close(entry.value); this.entries.delete(documentId); entry = undefined; }
    if (!entry) {
      if (this.entries.size >= this.limit) throw new Error("Room limit reached");
      entry = { ready: this.options.openRoom(documentId).then(value => {
        if (value.room.clock.documentId !== documentId) { close(value); throw new Error("Room namespace mismatch"); }
        return value;
      }), pins: 0, touched: this.now() };
      this.entries.set(documentId, entry);
    }
    const owned = entry;
    owned.pins += 1;
    let released = false;
    /** Releases one pin; stale callers cannot remove a replacement entry. */
    const release = (): void => { if (!released) { released = true; owned.pins -= 1; owned.touched = this.now(); } };
    try {
      const value = await owned.ready; owned.value = value;
      if (this.stopped) { close(value); throw new Error("Registry stopped"); }
      return { ...value, release };
    } catch (error) { release(); if (this.entries.get(documentId) === owned) this.entries.delete(documentId); throw error; }
  }

  /** Sweeps leases and safely evicts idle unpinned rooms with no admitted writes. */
  sweep(): void {
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.value && !entry.pins && !entry.value.room.state.pending && now - entry.touched >= this.idle) {
        close(entry.value); this.entries.delete(key);
      } else entry.value?.presence.sweep();
    }
  }

  /** @returns Completion after admission is closed and already-admitted durable writes finish. */
  async destroy(): Promise<void> {
    if (this.stopped) return; this.stopped = true;
    const entries = [...this.entries.values()]; this.entries.clear();
    await Promise.allSettled(entries.map(async entry => {
      const value = await entry.ready;
      close(value); await value.room.drain();
    }));
  }
}

/** @param hosted - Room and presence to stop, presence first. */
function close(hosted: RegistryHosted): void { hosted.presence.destroy(); hosted.room.destroy(); }

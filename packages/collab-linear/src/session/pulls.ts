import type { WireEntry } from "../protocol/types";
import { Timer } from "../protocol/clock";
import type { ResolvedLimits, SessionClock } from "./types";

/** Entries that arrived ahead of the client's version. */
interface Cached {
  readonly start: number;
  readonly entries: readonly WireEntry[];
  readonly bytes: number;
}

/**
 * The client's single outstanding pull and the entries cached while it is out
 * (R4). A pull without an answer in time is sent again under a new request id;
 * after a few failures in a row the connection is replaced. A cache over its
 * limits is dropped and the client asks for a snapshot instead.
 */
export class PullTracker {
  private request: { readonly id: string; readonly version: number } | null = null;
  private failures = 0;
  private readonly timer: Timer;
  private cached: Cached[] = [];
  private cachedBytes = 0;
  private cachedEntries = 0;

  /**
   * @param clock - Timers.
   * @param limits - Deadlines and cache limits.
   * @param send - Sends a pull for a version (-1 for a snapshot) under a request id.
   * @param exhausted - Replaces the connection after too many failed pulls.
   * @param newId - Creates request ids.
   */
  constructor(clock: SessionClock, private readonly limits: ResolvedLimits, private readonly send: (request: string, version: number) => void,
    private readonly exhausted: () => void, private readonly newId: () => string) {
    this.timer = new Timer(clock);
  }

  /** @returns Version of the outstanding pull, -1 for a snapshot, or null. */
  get outstanding(): number | null { return this.request?.version ?? null; }

  /** @param version - Client version to pull from, or -1 for a snapshot; a snapshot replaces an outstanding pull for entries. */
  pull(version: number): void {
    if (this.request !== null && (this.request.version === version || version >= 0)) return;
    this.issue(version);
  }

  /** @param request - Request id of a response. @returns Whether it answers the outstanding pull, which then ends. */
  answer(request: string): boolean {
    if (this.request?.id !== request) return false;
    this.request = null; this.failures = 0; this.timer.clear();
    return true;
  }

  /** @param start - Version of the first entry. @param entries - Entries past a gap. @returns False when the cache overflowed and was dropped. */
  cache(start: number, entries: readonly WireEntry[]): boolean {
    const bytes = JSON.stringify(entries).length;
    this.cached.push({ start, entries, bytes }); this.cachedBytes += bytes; this.cachedEntries += entries.length;
    if (this.cachedEntries <= this.limits.cacheEntries && this.cachedBytes <= this.limits.cacheBytes) return true;
    this.clearCache();
    return false;
  }

  /** @param version - Client version. @returns Cached entries that now continue it, removed from the cache. */
  take(version: number): Cached | undefined {
    this.cached = this.cached.filter((item) => {
      const keep = item.start + item.entries.length > version;
      if (!keep) { this.cachedBytes -= item.bytes; this.cachedEntries -= item.entries.length; }
      return keep;
    });
    const index = this.cached.findIndex((item) => item.start <= version);
    if (index < 0) return undefined;
    const [item] = this.cached.splice(index, 1);
    this.cachedBytes -= item!.bytes; this.cachedEntries -= item!.entries.length;
    return item;
  }

  /** @returns Number of cached entries. */
  get size(): number { return this.cachedEntries; }

  /** Forgets the outstanding pull and the cache, when the connection ends or the client resets. */
  reset(): void {
    this.request = null; this.failures = 0; this.timer.clear();
    this.clearCache();
  }

  /** Drops the cache. */
  private clearCache(): void { this.cached = []; this.cachedBytes = 0; this.cachedEntries = 0; }

  /** @param version - Version to pull. */
  private issue(version: number): void {
    this.request = { id: this.newId(), version };
    this.send(this.request.id, version);
    this.timer.set(this.limits.pullMs, () => {
      this.failures++;
      const retry = this.request!.version;
      this.request = null;
      if (this.failures >= this.limits.pullAttempts) { this.failures = 0; this.exhausted(); return; }
      this.issue(retry);
    });
  }
}

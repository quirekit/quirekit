import type { RosterDelta, RosterPeer, RosterSource } from "./types";

/** One coalesced ephemeral roster channel; it never reads document history or creates a local selection. */
export class RosterChannel<P extends RosterPeer> {
  private roster = new Map<string, string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;
  private readonly unsubscribe;

  /**
   * @param source - Room-owned roster.
   * @param owner - Exact authenticated connection.
   * @param publish - Sends one delta; failures are the transport's to handle.
   * @param delayMs - Coalescing window.
   */
  constructor(private readonly source: RosterSource<P>, private readonly owner: string,
    private readonly publish: (delta: RosterDelta<P>) => Promise<void>, private readonly delayMs = 25) {
    this.unsubscribe = source.subscribe(() => this.schedule());
  }

  /** @returns Complete initial remote roster; later messages carry coalesced deltas. */
  initial(): P[] {
    const peers = this.source.list(this.owner); this.roster = new Map(peers.map(peer => [peer.id, JSON.stringify(peer)])); return peers;
  }

  /** Releases the channel observer and timer without owning canonical presence or document state. */
  destroy(): void { if (this.stopped) return; this.stopped = true; this.unsubscribe(); clearTimeout(this.timer); this.timer = undefined; this.roster.clear(); }

  /** Coalesces latest ephemeral facts; durable document messages retain immediate ordering. */
  private schedule(): void {
    if (this.stopped || this.timer) return;
    this.timer = setTimeout(() => { this.timer = undefined; void this.flush(); }, this.delayMs);
  }

  /** @returns Completion of at most one latest roster delta. */
  private async flush(): Promise<void> {
    if (this.stopped) return;
    const peers = this.source.list(this.owner), next = new Map(peers.map(peer => [peer.id, JSON.stringify(peer)]));
    const upserts = peers.filter(peer => this.roster.get(peer.id) !== next.get(peer.id));
    const removed = [...this.roster.keys()].filter(id => !next.has(id));
    if (!upserts.length && !removed.length) return;
    this.roster = next;
    await this.publish({ upserts, removed }).catch(() => undefined);
  }
}

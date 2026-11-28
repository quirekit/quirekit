import { copy } from "../json/canonical";
import type { PresenceLease, PresenceLeaseOptions, PresenceRosterEntry, RosterPeer } from "./types";

/**
 * Room-local presence roster: connection owners, per-incarnation leases, limits and
 * sequence ordering. Positions are opaque here; the synchronization unit's adapter
 * validates and maps them and hands finished peers back.
 */
export class PresenceLeases<P extends RosterPeer> {
  private readonly entries = new Map<string, PresenceLease<P>>();
  private readonly owners = new Map<string, { ephemeral: boolean; seen: number }>();
  private readonly listeners = new Set<() => void>();
  private closed = false;
  private readonly now;
  private readonly lease;
  private readonly maxPeers;
  private readonly maxEntries;

  /** @param options - Bounded lease policy. */
  constructor(options: PresenceLeaseOptions = {}) {
    this.now = options.now ?? Date.now; this.lease = options.leaseMs ?? 6000;
    this.maxPeers = options.maxPeers ?? 64; this.maxEntries = options.maxEntries ?? 128;
    if ([this.lease, this.maxPeers, this.maxEntries].some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error("Invalid presence limits");
  }

  /** @returns Whether the roster was destroyed. */
  get stopped(): boolean { return this.closed; }

  /** @param listener - Small roster invalidation without document serialization. @returns Subscription disposal. */
  subscribe(listener: () => void): () => void {
    if (this.closed) throw new Error("Presence stopped");
    this.listeners.add(listener); return () => { this.listeners.delete(listener); };
  }

  /** @param owner - Server-authenticated connection identity. @param ephemeral - HTTP owners expire with their lease; sockets explicitly disconnect. */
  connect(owner: string, ephemeral = false): void {
    if (this.closed) throw new Error("Presence stopped");
    this.sweep();
    if (!this.owners.has(owner) && this.owners.size >= this.maxEntries) throw new Error("Presence owner limit reached");
    this.owners.set(owner, { ephemeral, seen: this.now() });
  }

  /** @param owner - Connection identity. @returns Whether it is connected. */
  connected(owner: string): boolean { return this.owners.has(owner); }

  /** @param key - Incarnation key. @returns Its current entry. */
  get(key: string): PresenceLease<P> | undefined { return this.entries.get(key); }

  /** @param owner - Connection excluded from the result. @returns Detached active peers. */
  list(owner: string): P[] {
    return copy([...this.entries.values()].filter(entry => entry.active && entry.owner !== owner).map(entry => entry.peer));
  }

  /** @returns Active owner/peer correspondence for a trusted IPC host, without document or credentials. */
  roster(): PresenceRosterEntry<P>[] {
    return copy([...this.entries.values()].filter(entry => entry.active).map(entry => ({ owner: entry.owner, peer: entry.peer })));
  }

  /** @param previous - Current entry for the key, if any. @param active - Whether the update advertises the peer. */
  reserve(previous: PresenceLease<P> | undefined, active: boolean): void {
    if (!previous && this.entries.size >= this.maxEntries) throw new Error("Presence entry limit reached");
    if (active && !previous?.active && [...this.entries.values()].filter(entry => entry.active).length >= this.maxPeers) {
      throw new Error("Presence participant limit reached");
    }
  }

  /** @param key - Incarnation key. @param entry - Accepted lease without its timestamp; the owner's lease is renewed too. */
  put(key: string, entry: Omit<PresenceLease<P>, "seen">): void {
    const previous = this.entries.get(key);
    const changed = previous?.active !== entry.active || JSON.stringify(previous?.peer) !== JSON.stringify(entry.peer);
    this.entries.set(key, { ...entry, seen: this.now() });
    const owner = this.owners.get(entry.owner);
    if (owner) owner.seen = this.now();
    if (changed) this.emit();
  }

  /** @param predicate - Entry test. @returns Whether any entry passes. */
  some(predicate: (entry: PresenceLease<P>) => boolean): boolean { return [...this.entries.values()].some(predicate); }

  /** @param next - New peer for an entry, or null to keep it; one notification covers the whole pass. */
  remap(next: (entry: PresenceLease<P>) => P | null): void {
    let changed = false;
    for (const [key, entry] of this.entries) {
      const peer = next(entry);
      if (peer === null) continue;
      this.entries.set(key, { ...entry, peer }); changed = true;
    }
    if (changed) this.emit();
  }

  /** @param owner - Closing server connection; a replacement owner's leases are untouched. */
  disconnect(owner: string): void {
    this.owners.delete(owner);
    let changed = false;
    for (const [key, entry] of this.entries) if (entry.owner === owner) { this.entries.delete(key); changed ||= entry.active; }
    if (changed) this.emit();
  }

  /** Expires crashed clients and old withdrawn entries without loading the document. */
  sweep(): void {
    for (const [owner, entry] of this.owners) if (entry.ephemeral && this.now() - entry.seen >= this.lease) this.owners.delete(owner);
    let changed = false;
    for (const [key, entry] of this.entries) if (this.now() - entry.seen >= this.lease) { this.entries.delete(key); changed ||= entry.active; }
    if (changed) this.emit();
  }

  /** Releases every lease and listener. */
  destroy(): void {
    if (this.closed) return; this.closed = true;
    this.entries.clear(); this.owners.clear(); this.listeners.clear();
  }

  /** Notifies isolated small subscribers; one broken observer cannot poison document delivery. */
  private emit(): void { for (const listener of this.listeners) { try { listener(); } catch { this.listeners.delete(listener); } } }
}

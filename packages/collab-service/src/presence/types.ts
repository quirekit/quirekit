/** A roster entry: anything with a stable peer id. */
export interface RosterPeer {
  /** Stable peer id within the room. */
  readonly id: string;
}

/** Room-owned ephemeral roster as one connection sees it. */
export interface RosterSource<P extends RosterPeer> {
  /** @param listener - Roster invalidation. @returns Subscription cleanup. */
  subscribe(listener: () => void): () => void;
  /** @param owner - Connection excluded from the result. @returns Detached active peers. */
  list(owner: string): P[];
}

/** Changes since the roster a connection last received. */
export interface RosterDelta<P extends RosterPeer> {
  /** Peers that are new or changed. */
  readonly upserts: P[];
  /** Ids of peers that left. */
  readonly removed: string[];
}

/** Bounded room-local leases; callers schedule sweeping, so an unused room owns no timer. */
export interface PresenceLeaseOptions {
  /** Maximum retained active and withdrawn entries; default 128. */
  readonly maxEntries?: number;
  /** Maximum active participants; default 64. */
  readonly maxPeers?: number;
  /** Lease duration in milliseconds; default 6000. */
  readonly leaseMs?: number;
  /** Injectable wall clock for deterministic expiry tests. */
  readonly now?: () => number;
}

/** One authenticated ephemeral incarnation, including a withdrawn entry that blocks stale revival. */
export interface PresenceLease<P> {
  /** Server connection that currently owns this key. */
  readonly owner: string;
  /** Authenticated persistent editor incarnation. */
  readonly clientId: string;
  /** Last accepted local lease timestamp. */
  readonly seen: number;
  /** Most recent sequence, including explicit withdrawal. */
  readonly sequence: number;
  /** Whether this incarnation is still advertised. */
  readonly active: boolean;
  /** Peer facts as the synchronization unit's adapter last produced them. */
  readonly peer: P;
}

/** Trusted internal roster ownership; never sent as a network peer or stored in document logs. */
export interface PresenceRosterEntry<P> {
  /** Host connection owning this active peer. */
  readonly owner: string;
  /** Detached peer facts. */
  readonly peer: P;
}

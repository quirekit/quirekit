/** Optional host-owned acquired-identity probe; the host may renew its durable lease in the same check. */
export interface RoomOwnership {
  /** Durable fencing term already acquired by this authority; never inferred from a potentially superseded snapshot. */
  readonly term: number;
  /** @param signal - Aborted on shutdown or total waiting timeout; the host must bound driver resources. @returns This exact document's durable fencing term. */
  readonly readTerm: (signal: AbortSignal) => Promise<number>;
  /** Delay after a completed successful probe; default 5000 milliseconds. */
  readonly intervalMs?: number;
  /** Total probe waiting deadline; default 2000 milliseconds. */
  readonly timeoutMs?: number;
  /** Optional lossy wake source; periodic durable checks remain the recovery authority. @param wake - Coalesced owned probe trigger. @returns Subscription cleanup. */
  readonly subscribe?: (wake: () => void) => () => void;
}

/** Durable database-clock ownership and an authenticated routing hint. */
export interface OwnerLocation {
  /** Host-authorized document namespace. */
  readonly documentId: string;
  /** Complete model/codec/policy compatibility ID. */
  readonly schemaId: string;
  /** Unique service-process incarnation, never a human identity. */
  readonly ownerId: string;
  /** Credential-free ws:/wss: endpoint subject to consumer admission. */
  readonly endpoint: string;
  /** Durable fencing term owned by this lease. */
  readonly term: number;
  /** Database-clock expiry in epoch milliseconds; clients must not use it to authorize writes. */
  readonly expiresAt: number;
}

/** Explicit host identity and finite lease policy. */
export interface OwnerClaim {
  /** Unique service-process incarnation. */
  readonly ownerId: string;
  /** Trusted public collaboration endpoint. */
  readonly endpoint: string;
  /** Exact installed model and policy. */
  readonly schemaId: string;
  /** Lease lifetime in milliseconds, measured by the persistent authority. */
  readonly leaseMs: number;
}

/** Host-implementable linearizable directory sharing the document write fence. */
export interface OwnerDirectory {
  /** @param documentId - Already initialized authorized namespace. @param claim - Trusted host identity. @returns Current valid owner; a remote valid owner is never displaced. */
  claim(documentId: string, claim: OwnerClaim): Promise<OwnerLocation>;
  /** @param location - Exactly acquired identity. @param leaseMs - New finite lifetime. @returns Renewed identity, or null after expiration/fencing. */
  renew(location: OwnerLocation, leaseMs: number): Promise<OwnerLocation | null>;
  /** @param location - Exactly acquired identity. @returns Whether that identity was released; late releases cannot affect a replacement. */
  release(location: OwnerLocation): Promise<boolean>;
  /** @param documentId - Authorized namespace. @returns Current valid location, or null without a live lease. */
  locate(documentId: string): Promise<OwnerLocation | null>;
}

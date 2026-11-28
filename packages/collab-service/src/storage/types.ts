/** One exact attempt and the result it received, kept until its incarnation retires. */
export interface AttemptRecord<R> {
  /** Client incarnation. */
  clientId: string;
  /** Authenticated owner. */
  actorId: string;
  /** Exact attempt identity. */
  attemptId: string;
  /** Canonical request JSON used for exact equality, not a weak hash. */
  request: string;
  /** Previously persisted result. */
  receipt: R;
}

/** Indexed identity and deduplication facts for one exact request. */
export interface ReceiptLookup<R> {
  /** Durable actor binding, absent for a fresh incarnation. */
  readonly actorId: string | null;
  /** Exact attempt result, including deterministic rejection/retry receipts. */
  readonly attempt: AttemptRecord<R> | null;
  /** First saved attempt for this operation, retained even after history compaction. */
  readonly accepted: AttemptRecord<R> | null;
  /** Permanent retirement or database-clock expiry; even removed exact/operation IDs cannot be reused. */
  readonly expired?: boolean;
}

/** Result of one bounded trusted incarnation-retirement transaction. */
export interface ClientRetirement {
  /** Whether this incarnation is permanently barred from accepting new work. */
  readonly retired: boolean;
  /** Exact-attempt payload rows removed in this finite batch. */
  readonly removedAttempts: number;
  /** Accepted-operation payload indexes removed in this finite batch. */
  readonly removedOperations: number;
}

/** The head facts every durable watermark carries. */
export interface WatchedHead {
  /** Document namespace. */
  readonly documentId: string;
  /** Model/codec/policy ID. */
  readonly schemaId: string;
  /** Monotonic durable revision. */
  readonly revision: number;
  /** Monotonic fencing term. */
  readonly term: number;
}

/** Durable metadata subscription; lossy wake hints never constitute saved document evidence. */
export interface HeadWatchOptions<H extends WatchedHead> {
  /** Exact authorized namespace. */
  readonly documentId: string;
  /** Complete required model/codec/policy ID. */
  readonly schemaId: string;
  /** @param signal - Bounded local wait, canceled on disposal. @returns Current durable head; the host must bound driver I/O too. */
  readonly readHead: (signal: AbortSignal) => Promise<H>;
  /** @param head - New complete durable metadata. @param previous - Previous observed metadata, null at initialization. */
  readonly onChange: (head: H, previous: H | null) => void;
  /** Terminal observer for failed/ambiguous metadata reads; no private driver messages are forwarded. */
  readonly onFailure: () => void;
  /** @param head - Read head. @param previous - Last accepted head. @returns Whether the unit's own fields are valid and did not regress. */
  readonly valid?: (head: H, previous: H | null) => boolean;
  /** Optional lossy wake source. @param wake - Coalesced durable-check trigger. @returns Disposal. */
  readonly subscribe?: (wake: () => void) => () => void;
  /** Completed-check fallback interval; default 5000ms. */
  readonly intervalMs?: number;
  /** Total metadata wait; default 2000ms. */
  readonly timeoutMs?: number;
}

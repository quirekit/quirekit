/** Minimal result shape implemented by node-postgres without a runtime driver dependency. */
export interface PostgresResult {
  /** Detached result rows with driver-decoded scalar values. */
  readonly rows: Record<string, unknown>[];
  /** Affected row count, if supplied by the host driver. */
  readonly rowCount?: number | null;
}

/** One acquired PostgreSQL connection, required for the entire transaction. */
export interface PostgresClient {
  /** @param text - Fixed/validated SQL statement. @param values - Parameter values. @returns PostgreSQL result rows. */
  query(text: string, values?: unknown[]): Promise<PostgresResult>;
  /** @param error - Destroy the connection after an ambiguous/error outcome when supplied. */
  release(error?: Error | boolean): void;
}

/** Caller-owned connection pool; the service never closes it. */
export interface PostgresPool {
  /** @returns One exclusive transaction-capable connection. */
  connect(): Promise<PostgresClient>;
}

/** Explicit SQL namespace and transaction deadline policy. */
export interface PostgresOptions {
  /** Validated schema identifier; default quirekit_collaboration. */
  readonly namespace?: string;
  /** Transaction statement timeout in milliseconds; default 10000. Host pool config bounds standalone reads/acquisition. */
  readonly statementTimeoutMs?: number;
  /** Row lock timeout in milliseconds; default 5000. */
  readonly lockTimeoutMs?: number;
  /** Acquired durable lease identity; lease-managed namespaces refuse unbound legacy mutations. */
  readonly ownership?: PostgresOwnerBinding;
}

/** Exact owner identity captured before a warm authority is constructed. */
export interface PostgresOwnerBinding {
  /** Unique service-process incarnation. */
  readonly ownerId: string;
  /** Durably acquired fencing term. */
  readonly term: number;
}

/** Qualified tables the service core owns, plus the head table its rows reference. */
export interface ServiceTables {
  /** One row per document: namespace, schema, revision and fencing term, plus the unit's own columns. */
  readonly heads: string;
  /** Durable single-document lease and route, including an expired ownership marker. */
  readonly owners: string;
  /** Trusted incarnation-to-actor index with retirement and expiry. */
  readonly actors: string;
  /** Exact attempt request/result rows. */
  readonly attempts: string;
  /** First accepted operation index, independent of history retention. */
  readonly accepted: string;
}

/** The head-row columns the service core reads; synchronization units add their own. */
export interface ServiceHead {
  /** Trusted document namespace. */
  readonly documentId: string;
  /** Host model, codec and policy compatibility ID. */
  readonly schemaId: string;
  /** CAS revision. */
  readonly revision: number;
  /** Fencing term required by every write. */
  readonly term: number;
  /** Optional durable client lifetime from first use; absence means no automatic expiration. */
  readonly incarnationLifetimeMs?: number;
}

/** Tiny lossy wake category; bodies, credentials and actor identities never enter NOTIFY. */
export type PostgresWakeKind = "head" | "owner";

/** node-postgres-compatible dedicated LISTEN connection, destroyed before returning to a shared pool. */
export interface PostgresNotificationClient extends PostgresClient {
  /** @param event - Native notification channel. @param listener - Small wake observer. @returns Driver listener registration. */
  addListener(event: "notification", listener: (value: { channel: string; payload?: string }) => void): unknown;
  /** @param event - Native connection loss. @param listener - Terminal observer. @returns Driver listener registration. */
  addListener(event: "error" | "end", listener: () => void): unknown;
  /** @param event - Native notification channel. @param listener - Registered observer. @returns Driver listener removal. */
  removeListener(event: "notification", listener: (value: { channel: string; payload?: string }) => void): unknown;
  /** @param event - Native connection loss. @param listener - Registered observer. @returns Driver listener removal. */
  removeListener(event: "error" | "end", listener: () => void): unknown;
}

/** Host pool capable of lending one connection for notification lifecycle. */
export interface PostgresNotificationPool {
  /** @returns One exclusive event-capable connection; host pool acquisition must also be bounded. */
  connect(): Promise<PostgresNotificationClient>;
}

/** Finite subscription, reconnection and dedicated connection policy. */
export interface PostgresNotificationOptions extends PostgresOptions {
  /** Maximum distinct subscribed documents; default 1000. */
  readonly maxDocuments?: number;
  /** Total connection plus LISTEN wait; default 5000ms. */
  readonly connectTimeoutMs?: number;
  /** Retry delay after native loss; default 1000ms. */
  readonly reconnectMs?: number;
}

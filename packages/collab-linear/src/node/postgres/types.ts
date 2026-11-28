import type { PostgresOptions, ServiceTables } from "@quirekit/collab-service/node";

/** Qualified tables of route C storage: the service core's, plus entries, snapshots and latest receipts. */
export interface LinearPostgresTables extends ServiceTables {
  /** Accepted entries per document and generation. */
  readonly entries: string;
  /** Retained snapshots per document and generation. */
  readonly snapshots: string;
  /** Each client's latest receipt, for `welcome.last`. */
  readonly latest: string;
}

/** Options of route C PostgreSQL storage. */
export interface LinearPostgresOptions extends PostgresOptions {
  /** Client lifetime from first use, after which its requests are answered `expired`; none by default. */
  readonly clientLifetimeMs?: number | undefined;
}

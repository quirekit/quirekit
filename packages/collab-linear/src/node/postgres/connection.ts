import { PostgresConnection, serviceTables, type PostgresPool } from "@quirekit/collab-service/node";
import type { LinearPostgresOptions, LinearPostgresTables } from "./types";

/** Service connection with the route C entry, snapshot and latest-receipt tables. */
export class LinearPostgresConnection extends PostgresConnection<LinearPostgresTables> {
  /** @param pool - Host-owned pool. @param options - Namespace and deadlines; default namespace `quirekit_linear`. */
  constructor(pool: PostgresPool, options: LinearPostgresOptions = {}) {
    super(pool, { ...options, namespace: options.namespace ?? "quirekit_linear" },
      (prefix) => ({ ...serviceTables(prefix), entries: `${prefix}entries`, snapshots: `${prefix}snapshots`, latest: `${prefix}latest_receipts` }), "qk_linear");
  }
}

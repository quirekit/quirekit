import { installServiceTables, type PostgresPool } from "@quirekit/collab-service/node";
import { LinearPostgresConnection } from "./connection";
import type { LinearPostgresOptions } from "./types";

/**
 * Installs the route C tables explicitly; nothing creates tables on request.
 * The head row holds the generation, version and first retained version; the
 * service core's tables hold identities, attempts and fencing.
 *
 * @param pool - Caller-owned pool.
 * @param options - Namespace and deadlines.
 * @returns Completion once the schema transaction commits.
 */
export async function installLinearPostgresSchema(pool: PostgresPool, options: LinearPostgresOptions = {}): Promise<void> {
  const connection = new LinearPostgresConnection(pool, options), table = connection.tables;
  await connection.assertDurability();
  await connection.transaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", [connection.namespace]);
    await client.query(`CREATE SCHEMA IF NOT EXISTS "${connection.namespace}"`);
    await client.query(`CREATE TABLE IF NOT EXISTS ${table.heads} (
      document_id text PRIMARY KEY, schema_id text NOT NULL, revision bigint NOT NULL CHECK(revision >= 0),
      term bigint NOT NULL CHECK(term > 0), generation text NOT NULL, version bigint NOT NULL CHECK(version >= 0),
      base_version bigint NOT NULL CHECK(base_version >= 0 AND base_version <= version), incarnation_lifetime_ms bigint CHECK(incarnation_lifetime_ms > 0))`);
    await client.query(`ALTER TABLE ${table.heads} ADD COLUMN IF NOT EXISTS record_version bigint NOT NULL DEFAULT 0`);
    await installServiceTables(client, table);
    await client.query(`CREATE TABLE IF NOT EXISTS ${table.entries} (
      document_id text NOT NULL REFERENCES ${table.heads}(document_id) ON DELETE CASCADE, generation text NOT NULL,
      version bigint NOT NULL CHECK(version > 0), payload text NOT NULL, PRIMARY KEY(document_id, generation, version))`);
    await client.query(`CREATE TABLE IF NOT EXISTS ${table.snapshots} (
      document_id text NOT NULL REFERENCES ${table.heads}(document_id) ON DELETE CASCADE, generation text NOT NULL,
      version bigint NOT NULL CHECK(version >= 0), payload text NOT NULL, PRIMARY KEY(document_id, generation, version))`);
    await client.query(`CREATE TABLE IF NOT EXISTS ${table.latest} (
      document_id text NOT NULL, client_id text NOT NULL, receipt text NOT NULL, PRIMARY KEY(document_id, client_id),
      FOREIGN KEY(document_id, client_id) REFERENCES ${table.actors}(document_id, client_id))`);
  });
}

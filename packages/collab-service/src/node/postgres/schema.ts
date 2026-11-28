import type { PostgresClient, ServiceTables } from "./types";

/**
 * Creates the service core's tables inside the caller's installation transaction, after
 * the head table exists and before any unit table that references accepted operations.
 * @param client - Installation transaction.
 * @param table - Qualified table names.
 * @returns Completion of the DDL statements.
 */
export async function installServiceTables(client: PostgresClient, table: ServiceTables): Promise<void> {
  await client.query(`CREATE TABLE IF NOT EXISTS ${table.owners} (
    document_id text PRIMARY KEY REFERENCES ${table.heads}(document_id) ON DELETE CASCADE,
    owner_id text NOT NULL, endpoint text NOT NULL, term bigint NOT NULL CHECK(term > 0),
    expires_at timestamptz NOT NULL)`);
  await client.query(`CREATE TABLE IF NOT EXISTS ${table.actors} (
    document_id text REFERENCES ${table.heads}(document_id) ON DELETE CASCADE,
    client_id text NOT NULL, actor_id text NOT NULL, PRIMARY KEY(document_id, client_id))`);
  await client.query(`ALTER TABLE ${table.actors} ADD COLUMN IF NOT EXISTS retired boolean NOT NULL DEFAULT false`);
  await client.query(`ALTER TABLE ${table.actors} ADD COLUMN IF NOT EXISTS expires_at timestamptz`);
  await client.query(`CREATE TABLE IF NOT EXISTS ${table.attempts} (
    document_id text NOT NULL, client_id text NOT NULL, attempt_id text NOT NULL, actor_id text NOT NULL,
    request text NOT NULL, receipt text NOT NULL, PRIMARY KEY(document_id, client_id, attempt_id),
    FOREIGN KEY(document_id, client_id) REFERENCES ${table.actors}(document_id, client_id))`);
  await client.query(`CREATE TABLE IF NOT EXISTS ${table.accepted} (
    document_id text NOT NULL, client_id text NOT NULL, operation_id text NOT NULL, attempt_id text NOT NULL,
    PRIMARY KEY(document_id, client_id, operation_id),
    FOREIGN KEY(document_id, client_id, attempt_id) REFERENCES ${table.attempts}(document_id, client_id, attempt_id))`);
}

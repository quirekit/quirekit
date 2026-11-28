import { canonical } from "../../json/canonical";
import { OwnerFencedError } from "../../ownership/errors";
import type { PostgresConnection } from "./connection";
import type { PostgresClient } from "./types";

/**
 * Checks the database clock under the document head lock; route hints never authorize mutations.
 * @param client - Same transaction already holding the document head row.
 * @param connection - Captured owner binding and namespace.
 * @param key - Canonical document key.
 * @returns Completion only for a live exact lease, or an unmanaged legacy namespace.
 */
export async function assertPostgresOwner(client: PostgresClient, connection: PostgresConnection, key: string): Promise<void> {
  const row = (await client.query(`SELECT owner_id,term,expires_at > clock_timestamp() AS live FROM ${connection.tables.owners} WHERE document_id=$1`, [key])).rows[0];
  const owner = connection.ownership;
  if (!row && !owner) return;
  if (!row || !owner || !row.live || row.owner_id !== canonical(owner.ownerId) || Number(row.term) !== owner.term) throw new OwnerFencedError();
}

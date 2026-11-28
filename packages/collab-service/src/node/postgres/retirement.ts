import { canonical } from "../../json/canonical";
import type { ClientRetirement } from "../../storage/types";
import type { PostgresConnection } from "./connection";
import { assertPostgresOwner } from "./fence";
import { postgresServiceHead } from "./rows";
import type { PostgresClient } from "./types";

/**
 * Permanently closes admission before bounded payload collection, preserving identity tombstones.
 * @param connection - Trusted current owner/namespace and database deadlines.
 * @param key - Bound document key.
 * @param clientId - Host-authorized incarnation.
 * @param actorId - Original trusted owner, never accepted directly from a client request.
 * @param maxAttempts - Finite exact-row deletion cap.
 * @param retained - Whether the unit still keeps history rows that reference this incarnation's receipts.
 * @returns Atomic retirement and payload deletion counts without changing the document version.
 */
export function retirePostgresClient(connection: PostgresConnection, key: string, clientId: string, actorId: string, maxAttempts: number,
  retained: (client: PostgresClient, incarnation: string) => Promise<boolean>): Promise<ClientRetirement> {
  if (!clientId || !actorId || !Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10000) throw new Error("Invalid client retirement");
  const table = connection.tables, incarnation = canonical(clientId);
  return connection.transaction(async client => {
    const head = postgresServiceHead((await client.query(`SELECT * FROM ${table.heads} WHERE document_id=$1 FOR UPDATE`, [key])).rows[0]);
    await assertPostgresOwner(client, connection, key);
    const actor = (await client.query(`SELECT actor_id FROM ${table.actors} WHERE document_id=$1 AND client_id=$2`, [key, incarnation])).rows[0];
    if (actor?.actor_id !== canonical(actorId)) throw new Error("identity-mismatch");
    const marked = await client.query(`UPDATE ${table.actors} SET retired=true WHERE document_id=$1 AND client_id=$2 AND NOT retired RETURNING client_id`, [key, incarnation]);
    let removedAttempts = 0, removedOperations = 0;
    // Retained history keeps its provenance reachable. Once history retention has passed it,
    // this finite batch deletes payloads but keeps the permanent actor tombstone.
    if (!await retained(client, incarnation)) {
      const rows = await client.query(`SELECT attempt_id FROM ${table.attempts} WHERE document_id=$1 AND client_id=$2 ORDER BY attempt_id LIMIT $3`, [key, incarnation, maxAttempts]);
      const ids = rows.rows.map(row => String(row.attempt_id));
      if (ids.length) {
        removedOperations = (await client.query(`DELETE FROM ${table.accepted} WHERE document_id=$1 AND client_id=$2 AND attempt_id=ANY($3::text[]) RETURNING operation_id`, [key, incarnation, ids])).rows.length;
        removedAttempts = (await client.query(`DELETE FROM ${table.attempts} WHERE document_id=$1 AND client_id=$2 AND attempt_id=ANY($3::text[]) RETURNING attempt_id`, [key, incarnation, ids])).rows.length;
      }
    }
    if (marked.rows.length || removedAttempts) {
      if (!Number.isSafeInteger(head.revision + 1)) throw new Error("PostgreSQL revision exhausted");
      await client.query(`UPDATE ${table.heads} SET revision=$2 WHERE document_id=$1`, [key, head.revision + 1]);
      await connection.notify(client, key, "head");
    }
    return { retired: true, removedAttempts, removedOperations };
  });
}

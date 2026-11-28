import { canonical } from "../../json/canonical";
import { IncarnationExpiredError } from "../../retention/errors";
import type { AttemptRecord, ReceiptLookup } from "../../storage/types";
import type { PostgresConnection } from "./connection";
import { postgresJson } from "./rows";
import type { PostgresClient } from "./types";

// Every write helper runs inside the caller's transaction after it locked the document head
// row, so no other owner can slip an attempt or fencing change between check and insert.

/**
 * Binds an incarnation to its actor on first use and refuses a different actor or an expired one.
 * @param client - Transaction holding the head lock.
 * @param connection - Namespace.
 * @param key - Canonical document key.
 * @param clientId - Incarnation.
 * @param actorId - Trusted actor.
 * @param lifetimeMs - Optional lifetime from first use.
 * @returns Completion once the binding holds.
 */
export async function bindPostgresActor(client: PostgresClient, connection: PostgresConnection, key: string,
  clientId: string, actorId: string, lifetimeMs: number | undefined): Promise<void> {
  const table = connection.tables, incarnation = canonical(clientId), actor = canonical(actorId);
  await client.query(`INSERT INTO ${table.actors}(document_id, client_id, actor_id, expires_at)
    VALUES($1,$2,$3,CASE WHEN $4::bigint IS NULL THEN NULL ELSE clock_timestamp()+$4::bigint*interval '1 millisecond' END)
    ON CONFLICT(document_id,client_id) DO NOTHING`, [key, incarnation, actor, lifetimeMs ?? null]);
  const binding = await client.query(`SELECT actor_id,retired OR coalesce(expires_at <= clock_timestamp(),false) AS expired
    FROM ${table.actors} WHERE document_id=$1 AND client_id=$2`, [key, incarnation]);
  if (binding.rows[0]?.actor_id !== actor) throw new Error("Incarnation owner differs");
  if (binding.rows[0]?.expired) throw new IncarnationExpiredError();
}

/**
 * @param client - Transaction holding the head lock.
 * @param connection - Namespace.
 * @param key - Canonical document key.
 * @param clientId - Incarnation.
 * @param operationId - Logical operation.
 * @returns Receipt of the attempt that first saved the operation, or undefined.
 */
export async function acceptedPostgresReceipt<R>(client: PostgresClient, connection: PostgresConnection, key: string,
  clientId: string, operationId: string): Promise<R | undefined> {
  const table = connection.tables;
  const previous = await client.query(`SELECT a.receipt FROM ${table.accepted} o JOIN ${table.attempts} a
    ON a.document_id=o.document_id AND a.client_id=o.client_id AND a.attempt_id=o.attempt_id
    WHERE o.document_id=$1 AND o.client_id=$2 AND o.operation_id=$3`, [key, canonical(clientId), canonical(operationId)]);
  return previous.rows[0] === undefined ? undefined : postgresJson<R>(previous.rows[0].receipt);
}

/**
 * Inserts the exact attempt and indexes the operations it newly accepted.
 * @param client - Transaction holding the head lock, after `bindPostgresActor`.
 * @param connection - Namespace.
 * @param key - Canonical document key.
 * @param attempt - Exact request and result.
 * @param operations - Operations this attempt saves for the first time.
 * @returns Completion of the inserts.
 */
export async function insertPostgresAttempt<R>(client: PostgresClient, connection: PostgresConnection, key: string,
  attempt: AttemptRecord<R>, operations: readonly string[]): Promise<void> {
  const table = connection.tables, incarnation = canonical(attempt.clientId), attemptKey = canonical(attempt.attemptId);
  await client.query(`INSERT INTO ${table.attempts}(document_id,client_id,attempt_id,actor_id,request,receipt)
    VALUES($1,$2,$3,$4,$5,$6)`, [key, incarnation, attemptKey, canonical(attempt.actorId), attempt.request, canonical(attempt.receipt)]);
  for (const operation of operations) {
    await client.query(`INSERT INTO ${table.accepted}(document_id,client_id,operation_id,attempt_id) VALUES($1,$2,$3,$4)`,
      [key, incarnation, canonical(operation), attemptKey]);
  }
}

/** @param row - Lookup row. @param prefix - Fixed result alias prefix. @param clientId - Requested incarnation. @returns Detached exact attempt or absent index row. */
function attempt<R>(row: Record<string, unknown>, prefix: string, clientId: string): AttemptRecord<R> | null {
  if (row[`${prefix}_attempt`] == null) return null;
  const request = row[`${prefix}_request`];
  if (typeof request !== "string") throw new Error("Invalid PostgreSQL request");
  return { clientId, actorId: postgresJson<string>(row[`${prefix}_actor`]),
    attemptId: postgresJson<string>(row[`${prefix}_attempt`]), request, receipt: postgresJson<R>(row[`${prefix}_receipt`]) };
}

/**
 * @param connection - Namespace.
 * @param key - Canonical document key.
 * @param clientId - Incarnation.
 * @param attemptId - Exact attempt.
 * @param operationId - Logical operation.
 * @returns Indexed durable ownership and outcomes without scanning history.
 */
export async function lookupPostgresReceipts<R>(connection: PostgresConnection, key: string, clientId: string,
  attemptId: string, operationId: string): Promise<ReceiptLookup<R>> {
  const table = connection.tables;
  const result = await connection.query(`SELECT c.actor_id AS owner,c.retired OR coalesce(c.expires_at <= clock_timestamp(),false) AS expired,
    a.attempt_id AS exact_attempt, a.actor_id AS exact_actor, a.request AS exact_request, a.receipt AS exact_receipt,
    s.attempt_id AS saved_attempt, s.actor_id AS saved_actor, s.request AS saved_request, s.receipt AS saved_receipt
    FROM (SELECT $2::text AS client_id) k
    LEFT JOIN ${table.actors} c ON c.document_id=$1 AND c.client_id=k.client_id
    LEFT JOIN ${table.attempts} a ON a.document_id=$1 AND a.client_id=k.client_id AND a.attempt_id=$3
    LEFT JOIN ${table.accepted} o ON o.document_id=$1 AND o.client_id=k.client_id AND o.operation_id=$4
    LEFT JOIN ${table.attempts} s ON s.document_id=o.document_id AND s.client_id=o.client_id AND s.attempt_id=o.attempt_id`,
  [key, canonical(clientId), canonical(attemptId), canonical(operationId)]);
  const row = result.rows[0]!;
  return { actorId: row.owner == null ? null : postgresJson<string>(row.owner), attempt: attempt<R>(row, "exact", clientId),
    accepted: attempt<R>(row, "saved", clientId), ...(row.expired ? { expired: true } : {}) };
}

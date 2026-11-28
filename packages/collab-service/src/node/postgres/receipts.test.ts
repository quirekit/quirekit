import { userInfo } from "node:os";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { canonical } from "../../json/canonical";
import { OwnerFencedError } from "../../ownership/errors";
import { IncarnationExpiredError } from "../../retention/errors";
import { receiptContract, type ContractReceipt } from "../../storage/contract";
import { TemporaryPostgresCluster } from "../../testing/cluster";
import { PostgresConnection, serviceTables } from "./connection";
import { PostgresOwnerDirectory } from "./directory";
import { assertPostgresOwner } from "./fence";
import { bindPostgresActor, insertPostgresAttempt, lookupPostgresReceipts } from "./receipts";
import { retirePostgresClient } from "./retirement";
import { installServiceTables } from "./schema";

describe.skipIf(process.env.QUIREKIT_COLLAB_POSTGRES_TEST !== "1")("PostgreSQL service tables", () => {
  const cluster = new TemporaryPostgresCluster();
  let pool: Pool, documents = 0;

  beforeAll(async () => {
    await cluster.start();
    pool = new Pool({ host: cluster.socket, database: "postgres", user: userInfo().username, max: 4 });
  }, 60_000);
  afterAll(async () => { await pool?.end(); await cluster.close(); }, 30_000);

  /** @param options - Connection options. @returns A fresh namespace with a minimal head table and one document. */
  async function open(options: { lifetimeMs?: number; ownership?: { ownerId: string; term: number } } = {}) {
    const namespace = `contract_${++documents}`;
    const connection = new PostgresConnection(pool, { namespace, ...(options.ownership ? { ownership: options.ownership } : {}) }, serviceTables, "qk_test");
    const key = canonical("doc");
    await connection.transaction(async client => {
      await client.query(`CREATE SCHEMA "${namespace}"`);
      await client.query(`CREATE TABLE ${connection.tables.heads} (document_id text PRIMARY KEY, schema_id text NOT NULL,
        revision bigint NOT NULL, term bigint NOT NULL, incarnation_lifetime_ms bigint)`);
      await installServiceTables(client, connection.tables);
      await client.query(`INSERT INTO ${connection.tables.heads} VALUES($1,$2,0,1,$3)`, [key, canonical("schema"), options.lifetimeMs ?? null]);
    });
    return { connection, key };
  }

  receiptContract(async () => {
    const { connection, key } = await open();
    return {
      append: (attempt, operations) => connection.transaction(async client => {
        await client.query(`SELECT 1 FROM ${connection.tables.heads} WHERE document_id=$1 FOR UPDATE`, [key]);
        await bindPostgresActor(client, connection, key, attempt.clientId, attempt.actorId, undefined);
        await insertPostgresAttempt(client, connection, key, attempt, operations);
      }),
      lookup: (clientId, attemptId, operationId) => lookupPostgresReceipts<ContractReceipt>(connection, key, clientId, attemptId, operationId)
    };
  });

  it("expires an incarnation by database clock and retires one permanently", async () => {
    const { connection, key } = await open({ lifetimeMs: 1 });
    await connection.transaction(client => bindPostgresActor(client, connection, key, "c1", "alice", 1));
    await new Promise(resolve => setTimeout(resolve, 5));
    await expect(connection.transaction(client => bindPostgresActor(client, connection, key, "c1", "alice", 1))).rejects.toBeInstanceOf(IncarnationExpiredError);
    expect((await lookupPostgresReceipts(connection, key, "c1", "a", "o")).expired).toBe(true);

    const other = await open();
    await other.connection.transaction(async client => {
      await bindPostgresActor(client, other.connection, other.key, "c2", "bob", undefined);
      await insertPostgresAttempt(client, other.connection, other.key, { clientId: "c2", actorId: "bob", attemptId: "a1", request: "{}", receipt: { status: "saved", operationId: "o1" } }, ["o1"]);
    });
    await expect(retirePostgresClient(other.connection, other.key, "c2", "eve", 10, async () => false)).rejects.toThrow("identity-mismatch");
    expect(await retirePostgresClient(other.connection, other.key, "c2", "bob", 10, async () => true)).toEqual({ retired: true, removedAttempts: 0, removedOperations: 0 });
    expect(await retirePostgresClient(other.connection, other.key, "c2", "bob", 10, async () => false)).toEqual({ retired: true, removedAttempts: 1, removedOperations: 1 });
    await expect(other.connection.transaction(client => bindPostgresActor(client, other.connection, other.key, "c2", "bob", undefined))).rejects.toBeInstanceOf(IncarnationExpiredError);
  });

  it("elects one owner, fences writes from any other binding and releases by exact identity", async () => {
    const { connection, key } = await open();
    const namespace = connection.namespace, directory = new PostgresOwnerDirectory(connection);
    const claim = { ownerId: "worker-1", endpoint: "ws://127.0.0.1:1/collab", schemaId: "schema", leaseMs: 60_000 };
    const owner = await directory.claim("doc", claim);
    expect(owner).toMatchObject({ ownerId: "worker-1", term: 2 });
    expect(await directory.claim("doc", { ...claim, ownerId: "worker-2", endpoint: "ws://127.0.0.1:2/collab" })).toMatchObject({ ownerId: "worker-1" });
    const bound = new PostgresConnection(pool, { namespace, ownership: { ownerId: "worker-1", term: 2 } }, serviceTables, "qk_test");
    const stale = new PostgresConnection(pool, { namespace, ownership: { ownerId: "worker-1", term: 1 } }, serviceTables, "qk_test");
    await bound.transaction(client => assertPostgresOwner(client, bound, key));
    await expect(stale.transaction(client => assertPostgresOwner(client, stale, key))).rejects.toBeInstanceOf(OwnerFencedError);
    await expect(connection.transaction(client => assertPostgresOwner(client, connection, key))).rejects.toBeInstanceOf(OwnerFencedError);
    expect(await directory.locate("doc")).toMatchObject({ ownerId: "worker-1", term: 2 });
    expect(await directory.release({ ...owner, term: 1 })).toBe(false);
    expect(await directory.release(owner)).toBe(true);
    expect(await directory.locate("doc")).toBeNull();
  });
});

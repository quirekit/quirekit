import { canonical, type ReceiptLookup } from "@quirekit/collab-service";
import {
  assertPostgresOwner, bindPostgresActor, insertPostgresAttempt, lookupPostgresReceipts, postgresInteger, postgresJson, retirePostgresClient,
  type PostgresClient, type PostgresPool
} from "@quirekit/collab-service/node";
import type { Receipt } from "../../protocol/types";
import type { LinearSnapshot, LinearStore, LinearWrite, StoredEntry } from "../../server/types";
import { LinearPostgresConnection } from "./connection";
import type { LinearPostgresOptions } from "./types";

/** The head row columns route C reads. */
interface LinearHead {
  readonly revision: number;
  readonly generation: string;
  readonly version: number;
  readonly base: number;
}

/**
 * Route C storage of one document in PostgreSQL. Every write locks the
 * document's head row, checks the owner lease (fencing), and writes the
 * attempt, its accepted entries and the head in one transaction (R11).
 */
export class PostgresLinearStore implements LinearStore {
  private readonly key: string;

  /** @param connection - Namespace connection. @param documentId - Document. @param options - Client lifetime. */
  private constructor(private readonly connection: LinearPostgresConnection, documentId: string, private readonly options: LinearPostgresOptions) {
    this.key = canonical(documentId);
  }

  /**
   * Opens a document's storage, creating it from an initial snapshot when it does not exist yet.
   *
   * @param pool - Caller-owned pool, with the schema installed.
   * @param documentId - Document.
   * @param initial - Snapshot used only when the document is new.
   * @param options - Namespace, owner binding, deadlines and client lifetime.
   * @returns Storage.
   */
  static async open(pool: PostgresPool, documentId: string, initial: LinearSnapshot, options: LinearPostgresOptions = {}): Promise<PostgresLinearStore> {
    const store = new PostgresLinearStore(new LinearPostgresConnection(pool, options), documentId, options);
    const table = store.connection.tables;
    await store.connection.transaction(async (client) => {
      const created = await client.query(`INSERT INTO ${table.heads}(document_id,schema_id,revision,term,generation,version,base_version,incarnation_lifetime_ms)
        VALUES($1,$2,0,1,$3,$4,$4,$5) ON CONFLICT(document_id) DO NOTHING RETURNING document_id`,
      [store.key, canonical("linear"), initial.generation, initial.version, options.clientLifetimeMs ?? null]);
      if (created.rows.length > 0) await store.insertSnapshot(client, initial);
    });
    return store;
  }

  /** @returns The earliest retained snapshot and the entries after it. */
  async load(): Promise<{ readonly snapshot: LinearSnapshot; readonly entries: readonly StoredEntry[] }> {
    const table = this.connection.tables;
    const head = toHead((await this.connection.query(`SELECT * FROM ${table.heads} WHERE document_id=$1`, [this.key])).rows[0]);
    const snapshot = (await this.connection.query(`SELECT payload FROM ${table.snapshots} WHERE document_id=$1 AND generation=$2 AND version=$3`, [this.key, head.generation, head.base])).rows[0];
    if (snapshot === undefined) throw new Error("PostgreSQL base snapshot missing");
    const entries = await this.connection.query(`SELECT payload FROM ${table.entries} WHERE document_id=$1 AND generation=$2 AND version>$3 ORDER BY version`, [this.key, head.generation, head.base]);
    return { snapshot: postgresJson<LinearSnapshot>(snapshot.payload), entries: entries.rows.map((row) => postgresJson<StoredEntry>(row.payload)) };
  }

  /** @param client - Client id. @param attempt - Attempt id. @returns Stored facts. */
  lookup(client: string, attempt: string): Promise<ReceiptLookup<Receipt>> {
    return lookupPostgresReceipts<Receipt>(this.connection, this.key, client, attempt, "");
  }

  /** @param client - Client id. @returns Its latest receipt. */
  async last(client: string): Promise<Receipt | null> {
    const row = (await this.connection.query(`SELECT receipt FROM ${this.connection.tables.latest} WHERE document_id=$1 AND client_id=$2`, [this.key, canonical(client)])).rows[0];
    return row === undefined ? null : postgresJson<Receipt>(row.receipt);
  }

  /** @param write - Receipt and entries, written together or not at all. @returns Completion after the commit. */
  append(write: LinearWrite): Promise<void> {
    const table = this.connection.tables, { attempt, entries } = write;
    return this.connection.transaction(async (client) => {
      const head = await this.lockHead(client);
      if (entries.length > 0 && attempt.receipt.version !== head.version + entries.length) throw new Error("Write does not follow the stored version");
      await bindPostgresActor(client, this.connection, this.key, attempt.clientId, attempt.actorId, this.options.clientLifetimeMs);
      await insertPostgresAttempt(client, this.connection, this.key, attempt, write.operations);
      for (const [index, entry] of entries.entries()) {
        await client.query(`INSERT INTO ${table.entries}(document_id,generation,version,payload) VALUES($1,$2,$3,$4)`, [this.key, head.generation, head.version + index + 1, canonical(entry)]);
      }
      await client.query(`INSERT INTO ${table.latest}(document_id,client_id,receipt) VALUES($1,$2,$3) ON CONFLICT(document_id,client_id) DO UPDATE SET receipt=EXCLUDED.receipt`,
        [this.key, canonical(attempt.clientId), canonical(attempt.receipt)]);
      await this.advance(client, head, head.version + entries.length, head.base);
    });
  }

  /** @param snapshot - Snapshot at an entry boundary of the current generation. @returns Completion. */
  snapshot(snapshot: LinearSnapshot): Promise<void> {
    return this.connection.transaction(async (client) => {
      const head = await this.lockHead(client);
      if (snapshot.generation !== head.generation || snapshot.version > head.version) throw new Error("Snapshot does not belong to the stored log");
      await this.insertSnapshot(client, snapshot);
    });
  }

  /** @param version - Oldest version still served. @returns First retained version. */
  trim(version: number): Promise<number> {
    const table = this.connection.tables;
    return this.connection.transaction(async (client) => {
      const head = await this.lockHead(client);
      const row = (await client.query(`SELECT max(version) AS base FROM ${table.snapshots} WHERE document_id=$1 AND generation=$2 AND version<=$3`, [this.key, head.generation, version])).rows[0];
      const base = row?.base == null ? head.base : postgresInteger(row.base);
      if (base <= head.base) return head.base;
      await client.query(`DELETE FROM ${table.entries} WHERE document_id=$1 AND generation=$2 AND version<=$3`, [this.key, head.generation, base]);
      await client.query(`DELETE FROM ${table.snapshots} WHERE document_id=$1 AND generation=$2 AND version<$3`, [this.key, head.generation, base]);
      await this.advance(client, head, head.version, base);
      return base;
    });
  }

  /** @param snapshot - Replacement under a new generation; receipts and identities stay. @returns Completion. */
  replace(snapshot: LinearSnapshot): Promise<void> {
    const table = this.connection.tables;
    return this.connection.transaction(async (client) => {
      const head = await this.lockHead(client);
      await client.query(`DELETE FROM ${table.entries} WHERE document_id=$1`, [this.key]);
      await client.query(`DELETE FROM ${table.snapshots} WHERE document_id=$1`, [this.key]);
      await client.query(`UPDATE ${table.heads} SET generation=$2,record_version=$3 WHERE document_id=$1`, [this.key, snapshot.generation, snapshot.version]);
      await this.insertSnapshot(client, snapshot);
      await this.advance(client, head, snapshot.version, snapshot.version);
    });
  }

  /** @param client - Client id to retire. @returns Completion; its later requests are answered `expired`. */
  async retire(client: string): Promise<void> {
    const table = this.connection.tables;
    const row = (await this.connection.query(`SELECT actor_id FROM ${table.actors} WHERE document_id=$1 AND client_id=$2`, [this.key, canonical(client)])).rows[0];
    if (row !== undefined) { await retirePostgresClient(this.connection, this.key, client, postgresJson<string>(row.actor_id), 1000, async () => false); return; }
    // An id that never wrote still gets a tombstone, so it can never start.
    await this.connection.transaction(async (tx) => {
      await this.lockHead(tx);
      await tx.query(`INSERT INTO ${table.actors}(document_id,client_id,actor_id,retired) VALUES($1,$2,$3,true) ON CONFLICT(document_id,client_id) DO UPDATE SET retired=true`,
        [this.key, canonical(client), canonical("")]);
    });
  }

  /** @returns Record watermark of the current generation. */
  async recordWatermark(): Promise<number> {
    const row = (await this.connection.query(`SELECT record_version FROM ${this.connection.tables.heads} WHERE document_id=$1`, [this.key])).rows[0];
    return row === undefined ? 0 : postgresInteger(row.record_version);
  }

  /** @param generation - Generation the watermark belongs to. @param version - New watermark. @returns Completion. */
  async setRecordWatermark(generation: string, version: number): Promise<void> {
    await this.connection.query(`UPDATE ${this.connection.tables.heads} SET record_version=greatest(record_version,$3) WHERE document_id=$1 AND generation=$2`, [this.key, generation, version]);
  }

  /** @param client - Transaction. @returns The locked head, after the owner check (fencing). */
  private async lockHead(client: PostgresClient): Promise<LinearHead> {
    const head = toHead((await client.query(`SELECT * FROM ${this.connection.tables.heads} WHERE document_id=$1 FOR UPDATE`, [this.key])).rows[0]);
    await assertPostgresOwner(client, this.connection, this.key);
    return head;
  }

  /** @param client - Transaction. @param head - Locked head. @param version - New version. @param base - New first retained version. @returns Completion. */
  private async advance(client: PostgresClient, head: LinearHead, version: number, base: number): Promise<void> {
    if (!Number.isSafeInteger(head.revision + 1)) throw new Error("PostgreSQL revision exhausted");
    await client.query(`UPDATE ${this.connection.tables.heads} SET revision=$2,version=$3,base_version=$4 WHERE document_id=$1`, [this.key, head.revision + 1, version, base]);
    await this.connection.notify(client, this.key, "head");
  }

  /** @param client - Transaction. @param snapshot - Snapshot. @returns Completion; an existing snapshot of that version is kept. */
  private async insertSnapshot(client: PostgresClient, snapshot: LinearSnapshot): Promise<void> {
    await client.query(`INSERT INTO ${this.connection.tables.snapshots}(document_id,generation,version,payload) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [this.key, snapshot.generation, snapshot.version, JSON.stringify(snapshot)]);
  }
}

/** @param row - Head row. @returns Route C head columns. */
function toHead(row: Record<string, unknown> | undefined): LinearHead {
  if (row === undefined) throw new Error("PostgreSQL document missing");
  if (typeof row.generation !== "string") throw new Error("Invalid PostgreSQL generation");
  return { revision: postgresInteger(row.revision), generation: row.generation, version: postgresInteger(row.version), base: postgresInteger(row.base_version) };
}

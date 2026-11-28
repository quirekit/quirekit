import { createHash } from "node:crypto";
import type { PostgresClient, PostgresOptions, PostgresPool, PostgresResult, ServiceTables } from "./types";

/** @param prefix - Channel prefix chosen by the synchronization unit. @param namespace - Validated installed namespace. @returns Fixed, identifier-safe channel under PostgreSQL's identifier length bound. */
export function postgresChannel(prefix: string, namespace: string): string {
  return `${prefix}_${createHash("sha256").update(namespace).digest("hex").slice(0, 40)}`;
}

/** @param prefix - Quoted schema prefix. @returns The service core's own table names. */
export function serviceTables(prefix: string): ServiceTables {
  return { heads: `${prefix}heads`, attempts: `${prefix}attempts`, accepted: `${prefix}accepted_operations`, actors: `${prefix}actors`, owners: `${prefix}owners` };
}

/** Parameters-only SQL with explicit same-connection transactions and durable local commits. */
export class PostgresConnection<T extends ServiceTables = ServiceTables> {
  readonly namespace: string;
  readonly tables: T;
  /** Fixed, identifier-safe NOTIFY channel for this namespace. */
  readonly channel: string;
  readonly ownership;
  private readonly statementTimeout: string;
  private readonly lockTimeout: string;

  /**
   * @param pool - Host-owned node-postgres-compatible pool.
   * @param options - Namespace/deadline policy.
   * @param tables - Builds every qualified table name from the quoted schema prefix.
   * @param channelPrefix - Channel name prefix chosen by the synchronization unit.
   */
  constructor(private readonly pool: PostgresPool, options: PostgresOptions, tables: (prefix: string) => T, channelPrefix: string) {
    this.namespace = options.namespace ?? "quirekit_collaboration";
    this.ownership = options.ownership ? { ...options.ownership } : undefined;
    if (this.ownership && (!/^[a-zA-Z0-9-]{1,100}$/u.test(this.ownership.ownerId)
      || !Number.isSafeInteger(this.ownership.term) || this.ownership.term < 1)) throw new Error("Invalid PostgreSQL owner binding");
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,62}$/u.test(this.namespace)) throw new Error("Invalid PostgreSQL namespace");
    if (!/^[a-z][a-z0-9_]{0,20}$/u.test(channelPrefix)) throw new Error("Invalid PostgreSQL channel prefix");
    const statementTimeout = options.statementTimeoutMs ?? 10000, lockTimeout = options.lockTimeoutMs ?? 5000;
    if ([statementTimeout, lockTimeout].some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error("Invalid PostgreSQL timeouts");
    this.statementTimeout = `${statementTimeout}ms`; this.lockTimeout = `${lockTimeout}ms`;
    this.tables = tables(`"${this.namespace}".`);
    this.channel = postgresChannel(channelPrefix, this.namespace);
  }

  /** @param text - Fixed SQL. @param values - Owned parameter values. @returns One query's detached result. */
  async query(text: string, values: unknown[] = []): Promise<PostgresResult> {
    const client = await this.pool.connect(); let broken = false;
    try { return await client.query(text, values); }
    catch (error) { broken = true; throw error; }
    finally { client.release(broken || undefined); }
  }

  /** @param action - Entire read/compare/append transaction on one connection. @returns Result only after COMMIT acknowledges local WAL durability. */
  async transaction<R>(action: (client: PostgresClient) => Promise<R>): Promise<R> {
    const client = await this.pool.connect(); let broken = false;
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('synchronous_commit', 'on', true), set_config('statement_timeout', $1, true), set_config('lock_timeout', $2, true)",
        [this.statementTimeout, this.lockTimeout]);
      const result = await action(client);
      await client.query("COMMIT"); return result;
    } catch (error) {
      broken = true;
      try { await client.query("ROLLBACK"); } catch { /* The connection is discarded; an unknown COMMIT is retried by exact identity. */ }
      throw error;
    } finally { client.release(broken || undefined); }
  }

  /** @returns Completion only when the host PostgreSQL WAL safety settings support durable local confirmation. */
  async assertDurability(): Promise<void> {
    const result = await this.query("SELECT current_setting('fsync') AS fsync, current_setting('full_page_writes') AS full_page_writes");
    if (result.rows[0]?.fsync !== "on" || result.rows[0]?.full_page_writes !== "on") throw new Error("PostgreSQL durable WAL settings required");
  }

  /** @param client - Same committing transaction. @param key - Canonical document key. @param kind - Small wake category. @returns Completion of transaction-owned notification enqueueing. */
  async notify(client: PostgresClient, key: string, kind: "head" | "owner"): Promise<void> {
    await client.query("SELECT pg_notify($1,$2)", [this.channel, JSON.stringify({ documentId: JSON.parse(key), kind })]);
  }
}

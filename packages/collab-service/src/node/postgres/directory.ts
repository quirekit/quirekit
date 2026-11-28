import { canonical } from "../../json/canonical";
import type { OwnerClaim, OwnerDirectory, OwnerLocation } from "../../ownership/types";
import { ownerEndpoint, validateOwnerClaim, validateOwnerLease, validateOwnerLocation } from "../../ownership/validation";
import type { PostgresConnection } from "./connection";
import { postgresJson, postgresServiceHead } from "./rows";

/** Same-database lease election; head-row locking linearizes writes, takeover and database-clock renewal. */
export class PostgresOwnerDirectory implements OwnerDirectory {
  /** @param connection - Installed namespace and finite database deadlines. */
  constructor(private readonly connection: PostgresConnection) {}

  /** @param documentId - Initialized authorized namespace. @param claim - Unique host identity and address. @returns Existing valid owner, or a newly fenced owner after durable commit. */
  claim(documentId: string, claim: OwnerClaim): Promise<OwnerLocation> {
    validateOwnerClaim(documentId, claim); const key = canonical(documentId), table = this.connection.tables;
    return this.connection.transaction(async client => {
      const head = postgresServiceHead((await client.query(`SELECT * FROM ${table.heads} WHERE document_id=$1 FOR UPDATE`, [key])).rows[0]);
      if (head.schemaId !== claim.schemaId) throw new Error("Incompatible owner model");
      const row = (await client.query(`SELECT *,expires_at > clock_timestamp() AS live,extract(epoch FROM expires_at)*1000 AS expires_ms
        FROM ${table.owners} WHERE document_id=$1`, [key])).rows[0];
      if (row?.live && Number(row.term) === head.term) {
        const current = this.location(row, head.schemaId);
        if (current.ownerId === claim.ownerId && current.endpoint !== ownerEndpoint(claim.endpoint)) throw new Error("Owner incarnation reused");
        return current;
      }
      if (![head.term + 1, head.revision + 1].every(Number.isSafeInteger)) throw new Error("Owner clock exhausted");
      await client.query(`UPDATE ${table.heads} SET term=$2,revision=$3 WHERE document_id=$1`, [key, head.term + 1, head.revision + 1]);
      const result = await client.query(`INSERT INTO ${table.owners}(document_id,owner_id,endpoint,term,expires_at)
        VALUES($1,$2,$3,$4,clock_timestamp()+$5::bigint*interval '1 millisecond')
        ON CONFLICT(document_id) DO UPDATE SET owner_id=EXCLUDED.owner_id,endpoint=EXCLUDED.endpoint,term=EXCLUDED.term,expires_at=EXCLUDED.expires_at
        RETURNING *,extract(epoch FROM expires_at)*1000 AS expires_ms`, [key, canonical(claim.ownerId), ownerEndpoint(claim.endpoint), head.term + 1, claim.leaseMs]);
      await this.connection.notify(client, key, "owner");
      return this.location(result.rows[0]!, head.schemaId);
    });
  }

  /** @param location - Exact acquired identity. @param leaseMs - Finite database-clock lifetime. @returns Renewed lease, or null without reviving an expired owner. */
  renew(location: OwnerLocation, leaseMs: number): Promise<OwnerLocation | null> {
    validateOwnerLocation(location); validateOwnerLease(leaseMs); const key = canonical(location.documentId), table = this.connection.tables;
    return this.connection.transaction(async client => {
      const head = postgresServiceHead((await client.query(`SELECT * FROM ${table.heads} WHERE document_id=$1 FOR UPDATE`, [key])).rows[0]);
      if (head.term !== location.term || head.schemaId !== location.schemaId) return null;
      const result = await client.query(`UPDATE ${table.owners} SET expires_at=clock_timestamp()+$5::bigint*interval '1 millisecond'
        WHERE document_id=$1 AND owner_id=$2 AND term=$3 AND endpoint=$4 AND expires_at > clock_timestamp()
        RETURNING *,extract(epoch FROM expires_at)*1000 AS expires_ms`, [key, canonical(location.ownerId), location.term, ownerEndpoint(location.endpoint), leaseMs]);
      return result.rows[0] ? this.location(result.rows[0], head.schemaId) : null;
    });
  }

  /** @param location - Exact drained owner identity. @returns Whether that valid owner was expired without deleting the lease-managed marker. */
  release(location: OwnerLocation): Promise<boolean> {
    validateOwnerLocation(location); const key = canonical(location.documentId), table = this.connection.tables;
    return this.connection.transaction(async client => {
      const head = postgresServiceHead((await client.query(`SELECT * FROM ${table.heads} WHERE document_id=$1 FOR UPDATE`, [key])).rows[0]);
      if (head.term !== location.term || head.schemaId !== location.schemaId) return false;
      const result = await client.query(`UPDATE ${table.owners} SET expires_at=clock_timestamp()
        WHERE document_id=$1 AND owner_id=$2 AND term=$3 AND endpoint=$4 AND expires_at > clock_timestamp() RETURNING document_id`,
      [key, canonical(location.ownerId), location.term, ownerEndpoint(location.endpoint)]);
      if (result.rows.length) await this.connection.notify(client, key, "owner");
      return !!result.rows.length;
    });
  }

  /** @param documentId - Already authorized namespace. @returns Live compatible route from the database clock, never a cached owner. */
  async locate(documentId: string): Promise<OwnerLocation | null> {
    const table = this.connection.tables;
    const result = await this.connection.query(`SELECT o.*,h.schema_id,extract(epoch FROM o.expires_at)*1000 AS expires_ms
      FROM ${table.owners} o JOIN ${table.heads} h USING(document_id)
      WHERE o.document_id=$1 AND o.term=h.term AND o.expires_at > clock_timestamp()`, [canonical(documentId)]);
    return result.rows[0] ? this.location(result.rows[0], postgresJson<string>(result.rows[0].schema_id)) : null;
  }

  /** @param row - Actual database row. @param schemaId - Head-owned compatible model. @returns Validated detached route. */
  private location(row: Record<string, unknown>, schemaId: string): OwnerLocation {
    const location = { documentId: postgresJson<string>(row.document_id), schemaId, ownerId: postgresJson<string>(row.owner_id),
      endpoint: String(row.endpoint), term: Number(row.term), expiresAt: Number(row.expires_ms) };
    validateOwnerLocation(location); return location;
  }
}

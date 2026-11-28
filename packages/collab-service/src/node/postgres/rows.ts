import type { ServiceHead } from "./types";

/** @param value - Driver bigint/integer scalar. @returns Safe JS clock integer, refusing silent rounding. */
export function postgresInteger(value: unknown): number {
  if ((typeof value !== "string" && typeof value !== "number") || !/^\d+$/u.test(String(value))) throw new Error("Invalid PostgreSQL clock");
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) throw new Error("PostgreSQL clock exceeds safe range");
  return number;
}

/** @param value - Canonical JSON text field. @returns Detached exact protocol data, including escaped NUL and lone surrogates. */
export function postgresJson<T>(value: unknown): T {
  if (typeof value !== "string") throw new Error("Invalid PostgreSQL payload");
  return JSON.parse(value) as T;
}

/** @param row - One head row. @returns The service columns, validated. */
export function postgresServiceHead(row: Record<string, unknown> | undefined): ServiceHead {
  if (!row) throw new Error("PostgreSQL document missing");
  const documentId = postgresJson<unknown>(row.document_id), schemaId = postgresJson<unknown>(row.schema_id);
  if (typeof documentId !== "string" || !documentId || typeof schemaId !== "string" || !schemaId) throw new Error("Invalid PostgreSQL namespace facts");
  const head: ServiceHead = { documentId, schemaId, revision: postgresInteger(row.revision), term: postgresInteger(row.term),
    ...(row.incarnation_lifetime_ms == null ? {} : { incarnationLifetimeMs: postgresInteger(row.incarnation_lifetime_ms) }) };
  if (head.term < 1) throw new Error("Corrupt PostgreSQL head");
  return head;
}

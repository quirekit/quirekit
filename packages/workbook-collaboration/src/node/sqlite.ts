import { DatabaseSync } from "node:sqlite";
import { WorkbookError, type WorkbookSnapshot } from "@quirekit/workbook";
import { validWorkbookRoomIdentity } from "../room/request";
import type { WorkbookRoomHead, WorkbookRoomRecord } from "../room/types";
import { openWorkbookVersionCatalog } from "./versions/catalog";
import type { SqliteWorkbookRoomStore } from "./types";

/** @param source - Writable path, :memory:, or a host-managed connection shared with room metadata.
 * @returns Fenced native workbook log storage. The caller keeps ownership of a supplied connection. */
export function openSqliteWorkbookRoomStore(source: string | DatabaseSync): SqliteWorkbookRoomStore {
  const database = typeof source === "string" ? new DatabaseSync(source) : source;
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    PRAGMA busy_timeout = 2000;
    CREATE TABLE IF NOT EXISTS workbook_rooms (
      id TEXT PRIMARY KEY,
      baseline TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      revision INTEGER NOT NULL,
      term INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS workbook_room_operations (
      room_id TEXT NOT NULL REFERENCES workbook_rooms(id),
      sequence INTEGER NOT NULL,
      actor_id TEXT NOT NULL,
      operation_id TEXT NOT NULL,
      record TEXT NOT NULL,
      PRIMARY KEY(room_id, sequence),
      UNIQUE(room_id, actor_id, operation_id)
    ) STRICT;
  `);
  const create = database.prepare("INSERT INTO workbook_rooms VALUES (?, ?, 0, ?, 0) ON CONFLICT(id) DO NOTHING");
  const acquire = database.prepare("UPDATE workbook_rooms SET term = term + 1 WHERE id = ? AND term < 9007199254740991 RETURNING term");
  const read = database.prepare("SELECT baseline, sequence, revision, term FROM workbook_rooms WHERE id = ?");
  const head = database.prepare("SELECT sequence, revision, term FROM workbook_rooms WHERE id = ?");
  const entries = database.prepare("SELECT record FROM workbook_room_operations WHERE room_id = ? AND sequence > ? ORDER BY sequence LIMIT ?");
  const lookup = database.prepare("SELECT record FROM workbook_room_operations WHERE room_id = ? AND actor_id = ? AND operation_id = ?");
  const advance = database.prepare(`UPDATE workbook_rooms SET sequence = ?, revision = ?
    WHERE id = ? AND sequence = ? AND revision = ? AND term = ?`);
  const insert = database.prepare("INSERT INTO workbook_room_operations VALUES (?, ?, ?, ?, ?)");
  return {
    ...openWorkbookVersionCatalog(database),
    create(id, initial) {
      if (!validWorkbookRoomIdentity(id) || initial.version !== 1 || !Number.isSafeInteger(initial.revision) || initial.revision < 0) {
        throw new WorkbookError("invalid-input", "A workbook room needs a valid version 1 checkpoint.");
      }
      return create.run(id, JSON.stringify(initial), initial.revision).changes === 1;
    },
    acquire(id) {
      const term = acquire.get(id)?.term;
      if (typeof term !== "number") throw new WorkbookError("unknown-sheet", "The workbook room could not be acquired.");
      return term;
    },
    read(id) {
      const row = read.get(id);
      return row ? { workbook: JSON.parse(String(row.baseline)) as WorkbookSnapshot, head: readWorkbookHead(row) } : null;
    },
    head(id) {
      const row = head.get(id);
      return row ? readWorkbookHead(row) : null;
    },
    entries(id, after, limit) {
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 64) throw new WorkbookError("resource-limit", "Invalid workbook log page size.");
      return entries.all(id, after, limit).map(row => JSON.parse(String(row.record)) as WorkbookRoomRecord);
    },
    lookup(id, actor, operationId) {
      const row = lookup.get(id, actor, operationId);
      return row ? JSON.parse(String(row.record)) as WorkbookRoomRecord : null;
    },
    append(id, expected, saved) {
      const { receipt } = saved.entry;
      if (saved.sequence !== expected.sequence + 1 || receipt.baseRevision !== expected.revision
        || (receipt.revision !== expected.revision && receipt.revision !== expected.revision + 1)) {
        throw new WorkbookError("invalid-input", "A durable workbook operation must follow its exact predecessor.");
      }
      database.exec("BEGIN IMMEDIATE");
      try {
        const moved = advance.run(saved.sequence, receipt.revision, id, expected.sequence, expected.revision, expected.term).changes === 1;
        if (moved) insert.run(id, saved.sequence, saved.actorId, saved.operationId, JSON.stringify(saved));
        database.exec("COMMIT");
        return moved;
      } catch (error) {
        try { database.exec("ROLLBACK"); } catch { /* An ambiguous commit is resolved by looking up the operation at the durable head. */ }
        throw error;
      }
    },
    close() { if (typeof source === "string") database.close(); }
  };
}

/** @param row - Columns from the strict room table. @returns Expected write fence and contiguous clocks. */
function readWorkbookHead(row: Record<string, unknown>): WorkbookRoomHead {
  const { sequence, revision, term } = row;
  if (typeof sequence !== "number" || !Number.isSafeInteger(sequence) || sequence < 0 || typeof revision !== "number"
    || !Number.isSafeInteger(revision) || revision < 0 || typeof term !== "number" || !Number.isSafeInteger(term) || term < 0) {
    throw new WorkbookError("invalid-input", "The durable workbook room has an invalid head.");
  }
  return { sequence, revision, term };
}

import type { DatabaseSync } from "node:sqlite";
import { WorkbookError } from "@quirekit/workbook";
import type { WorkbookRoomVersion } from "../../room/versions/types";
import type { SqliteWorkbookRoomStore } from "../types";

const pageSize = 20;

/** @param db - Host's room log connection. @returns Persistent version names and paged metadata read from immutable room revisions. */
export function openWorkbookVersionCatalog(db: DatabaseSync): Pick<SqliteWorkbookRoomStore, "versions" | "nameVersion"> {
  db.exec(`
    CREATE TABLE IF NOT EXISTS workbook_room_version_names (
      room_id TEXT NOT NULL REFERENCES workbook_rooms(id),
      sequence INTEGER NOT NULL,
      name TEXT NOT NULL,
      PRIMARY KEY(room_id, sequence)
    ) STRICT;
  `);
  const page = db.prepare(`
    WITH versions AS (
      SELECT sequence, json_extract(record, '$.entry.receipt.revision') AS revision,
        json_extract(record, '$.author') AS author, json_extract(record, '$.acceptedAt') AS acceptedAt,
        json_extract(record, '$.entry.receipt.restoredFromRevision') AS restoredFromRevision
      FROM workbook_room_operations
      WHERE room_id = :room AND sequence < :before
        AND json_extract(record, '$.entry.receipt.revision') > json_extract(record, '$.entry.receipt.baseRevision')
      UNION ALL
      SELECT 0, json_extract(baseline, '$.revision'), NULL, NULL, NULL FROM workbook_rooms WHERE id = :room AND 0 < :before
    )
    SELECT version.*, label.name AS name FROM versions AS version
    LEFT JOIN workbook_room_version_names AS label ON label.room_id = :room AND label.sequence = version.sequence
    WHERE (:named = 0 OR label.name IS NOT NULL)
    ORDER BY version.sequence DESC LIMIT :limit
  `);
  const known = db.prepare(`
    SELECT 1 FROM workbook_rooms WHERE id = :room AND :sequence = 0
    UNION ALL SELECT 1 FROM workbook_room_operations WHERE room_id = :room AND sequence = :sequence
      AND json_extract(record, '$.entry.receipt.revision') > json_extract(record, '$.entry.receipt.baseRevision')
  `);
  const set = db.prepare(`INSERT INTO workbook_room_version_names VALUES (?, ?, ?)
    ON CONFLICT(room_id, sequence) DO UPDATE SET name = excluded.name`);
  const unset = db.prepare("DELETE FROM workbook_room_version_names WHERE room_id = ? AND sequence = ?");
  return {
    versions(room, before, named) {
      if (before !== undefined && (!Number.isSafeInteger(before) || before < 1)) throw invalid();
      const rows = page.all({ room, before: before ?? Number.MAX_SAFE_INTEGER, named: Number(named), limit: pageSize + 1 });
      const entries = rows.slice(0, pageSize).map(readVersion);
      return { entries, ...(rows.length > pageSize && { next: entries.at(-1)!.sequence }) };
    },
    nameVersion(room, sequence, name) {
      if (!Number.isSafeInteger(sequence) || sequence < 0 || !known.get({ room, sequence })) throw invalid();
      if (name === null) { unset.run(room, sequence); return; }
      const trimmed = name.trim();
      if (!trimmed || trimmed.length > 80 || /[\u0000-\u001f\u007f]/u.test(trimmed)) {
        throw new WorkbookError("invalid-input", "请输入 1 到 80 个字符的版本名称。");
      }
      set.run(room, sequence, trimmed);
    }
  };
}

/** @param row - SQLite projection without any workbook cell data. @returns Public version metadata. */
function readVersion(row: Record<string, unknown>): WorkbookRoomVersion {
  const { sequence, revision, author, acceptedAt, restoredFromRevision, name } = row;
  return { sequence: Number(sequence), revision: Number(revision), ...(typeof author === "string" && { author }),
    ...(typeof acceptedAt === "number" && { acceptedAt }), ...(typeof restoredFromRevision === "number" && { restoredFromRevision }),
    ...(typeof name === "string" && { name }) };
}

/** @returns A generic failure for an unavailable or malformed version. */
function invalid(): WorkbookError { return new WorkbookError("invalid-input", "找不到此工作簿版本。"); }

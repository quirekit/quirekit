import { WorkbookError, type WorkbookJournal, type WorkbookSnapshot } from "@quirekit/workbook";
import type { WorkbookRoomCursor, WorkbookRoomHead, WorkbookRoomRecord, WorkbookRoomRevision, WorkbookRoomStore } from "./types";

const encoding = new TextEncoder();
const pageEntries = 8;
const pageBytes = 4 * 1024 * 1024;
/** Maximum encoded revision accepted by a room, leaving space for the envelope. */
export const workbookRoomRevisionLimit = pageBytes - 2048;

/** @param value - Detached JSON contract. @returns UTF-8 byte count, including Unicode cell values. */
export function workbookRoomBytes(value: unknown): number { return encoding.encode(JSON.stringify(value)).length; }

/** @param snapshot - Native workbook reopened with the same options as the room authority.
 * @param limit - Inclusive UTF-8 byte limit for the entire baseline.
 * @returns Whether the exact wire JSON fits, stopping early on large repeated cell values. */
export function fitsWorkbookRoomBaseline(snapshot: WorkbookSnapshot, limit: number): boolean {
  if (!Number.isSafeInteger(limit) || limit <= 0) return false;
  const exceeded = new Error();
  let remaining = limit;
  /** @param key - Property name, array index or root. @param value - Plain snapshot field.
   * @returns The unchanged JSON value while the lower bound fits. */
  function charge(this: unknown, key: string, value: unknown): unknown {
    if (value === undefined) return value;
    // Array indices and the root key have no wire representation. Count only guaranteed bytes
    // before JSON escaping, separators and multibyte characters are measured by the native codec.
    if (key && !Array.isArray(this)) remaining -= key.length + 3;
    remaining -= typeof value === "string" ? value.length + 2 : typeof value === "object" ? 2 : 1;
    if (remaining < 0) throw exceeded;
    return value;
  }
  try {
    const json = JSON.stringify(snapshot, charge);
    return json.length <= limit && encoding.encode(json).length <= limit;
  } catch (error) {
    if (error === exceeded) return false;
    throw error;
  }
}

/** @param record - Private stored receipt. @returns The confirmed transition visible to all authorized readers. */
export function workbookRoomRevision({ sequence, actorId, author, entry }: WorkbookRoomRecord): WorkbookRoomRevision {
  return { sequence, actorId, author, entry };
}

/** @param store - Room's durable repository. @param id - Room namespace. @param sequence - Existing record index.
 * @returns Its exact record, rejecting a gap. */
export function workbookRoomRecord(store: WorkbookRoomStore, id: string, sequence: number): WorkbookRoomRecord {
  const record = store.entries(id, sequence - 1, 1)[0];
  if (!record || record.sequence !== sequence) throw new WorkbookError("stale-revision", "The requested workbook revision is unavailable.");
  return record;
}

/** @param store - Durable repository. @param id - Room namespace. @param initialRevision - Baseline clock.
 * @param head - Current cursor. @param cursor - Cursor supplied by the replica.
 * Checks both sequence and content revision so a client cannot join at an ambiguous predecessor. */
export function assertWorkbookRoomCursor(store: WorkbookRoomStore, id: string, initialRevision: number, head: WorkbookRoomCursor, cursor: WorkbookRoomCursor): void {
  const { sequence, revision } = cursor;
  if (sequence > head.sequence) throw new WorkbookError("stale-revision", "The requested workbook cursor is ahead of this room.");
  const actual = sequence === head.sequence ? head.revision : sequence === 0 ? initialRevision : workbookRoomRecord(store, id, sequence).entry.receipt.revision;
  if (revision !== actual) throw new WorkbookError("stale-revision", "The confirmed workbook revision does not match this cursor.");
}

/** @param store - Durable repository. @param id - Room namespace. @param after - Exclusive lower boundary.
 * @returns One byte- and count-bounded page in original acceptance order. */
export function workbookRoomPage(store: WorkbookRoomStore, id: string, after: number): readonly WorkbookRoomRevision[] {
  const records = store.entries(id, after, pageEntries);
  const page: WorkbookRoomRevision[] = [];
  let bytes = 0;
  for (const record of records) {
    const revision = workbookRoomRevision(record);
    bytes += workbookRoomBytes(revision) + 1;
    if (bytes > pageBytes) break;
    page.push(revision);
  }
  if (!page.length && records.length) throw new WorkbookError("resource-limit", "A durable workbook revision exceeds the synchronization envelope.");
  return page;
}

/** @param store - Durable repository. @param id - Room namespace. @param after - Last safe local operation.
 * @param through - Current durable sequence. @returns Intervening operations within the conflict-check window. */
export function* workbookRoomIntervening(store: WorkbookRoomStore, id: string, after: number, through: number): IterableIterator<WorkbookRoomRecord> {
  if (through - after > 512) throw new WorkbookError("stale-revision", "This operation is outside the workbook conflict-check window.");
  let sequence = after;
  while (sequence < through) {
    const page = store.entries(id, sequence, Math.min(pageEntries, through - sequence));
    if (!page.length) throw new WorkbookError("stale-revision", "The intervening workbook history is incomplete.");
    for (const entry of page) {
      if (entry.sequence !== ++sequence) throw new WorkbookError("stale-revision", "The intervening workbook history is incomplete.");
      yield entry;
    }
  }
}

/** @param journal - Session opened from the immutable checkpoint. @param initial - Checkpoint with stable identities.
 * @param head - Acquired durable head. @param store - Persistence. @param id - Room namespace.
 * @param onRecord - Reconstructs the author cursors from accepted operations. @returns Completion of all confirmed transitions. */
export async function replayWorkbookRoomLog(journal: WorkbookJournal, initial: WorkbookSnapshot, head: WorkbookRoomHead,
  store: WorkbookRoomStore, id: string, onRecord: (record: WorkbookRoomRecord) => void): Promise<void> {
  let sequence = 0;
  while (sequence < head.sequence) {
    const page = store.entries(id, sequence, Math.min(pageEntries, head.sequence - sequence));
    if (!page.length) throw new WorkbookError("invalid-input", "The workbook journal is missing accepted revisions.");
    for (const record of page) {
      if (record.sequence !== ++sequence || record.entry.workbookId !== initial.id) throw new WorkbookError("invalid-input", "The workbook journal has an invalid sequence.");
      await journal.replay(record.entry);
      onRecord(record);
    }
  }
  if (journal.session.revision !== head.revision) throw new WorkbookError("invalid-input", "The workbook journal does not reach its durable head.");
}

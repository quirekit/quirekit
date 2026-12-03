import { openWorkbookJournal, WorkbookError, type WorkbookAppearance, type WorkbookSnapshot } from "@quirekit/workbook";
import { replayWorkbookRoomLog, workbookRoomRecord } from "../log";
import type { WorkbookRoomStore } from "../types";

/** @param store - Durable room log. @param room - Trusted room namespace. @param sequence - Immutable version position.
 * @param appearance - Layout retained from the room's original XLSX. @param signal - Lifetime of a read request.
 * @returns Detached authored state, reconstructed without calculating intermediate formula results. */
export async function readWorkbookRoomCheckpoint(store: WorkbookRoomStore, room: string, sequence: number,
  appearance?: WorkbookAppearance, signal?: AbortSignal): Promise<WorkbookSnapshot> {
  signal?.throwIfAborted();
  const baseline = store.read(room);
  if (!baseline || !Number.isSafeInteger(sequence) || sequence < 0 || sequence > baseline.head.sequence) {
    throw new WorkbookError("invalid-input", "找不到此工作簿版本。");
  }
  if (sequence === 0) return baseline.workbook;
  const { receipt } = workbookRoomRecord(store, room, sequence).entry;
  const journal = await openWorkbookJournal(baseline.workbook, { appearance, isEditable: () => false });
  try {
    await replayWorkbookRoomLog(journal, baseline.workbook, { ...baseline.head, sequence, revision: receipt.revision },
      store, room, () => signal?.throwIfAborted());
    return journal.session.snapshot();
  } finally { await journal.session.close(); }
}

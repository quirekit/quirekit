import { mapWorkbookPosition, WorkbookError, type WorkbookAddress } from "@quirekit/workbook";
import { workbookRoomIntervening } from "../log";
import type { WorkbookRoomStore } from "../types";
import type { WorkbookCollectionGrant } from "./types";

/** @param store - Durable native edit log. @param room - Current namespace. @returns Lazy projection of published form column bindings. */
export function createWorkbookCollectionPositions(store: WorkbookRoomStore, room: string) {
  const projected = new Map<string, { sequence: number; addresses: readonly WorkbookAddress[] | null }>();

  /** @param grant - Linked form whose coordinates need resolving. @param through - Confirmed sequence in the writer lane.
   * @returns Current header cells in public question order, or null for a retired binding. */
  return function headers(grant: WorkbookCollectionGrant, through: number): readonly WorkbookAddress[] | null {
    const { form } = grant;
    const { sheetId, startRow, startColumn } = form.header;
    const prior = projected.get(grant.id);
    if (form.sequence > through) throw new WorkbookError("stale-revision", "收集表引用了尚未确认的版本。");
    let sequence = prior?.sequence ?? form.sequence;
    let addresses: readonly WorkbookAddress[] | null = prior ? prior.addresses : form.fields.map((_, index) =>
      ({ sheetId, row: startRow, column: startColumn + index }));
    // Advance lazily by bounded history pages, then reuse the mapped binding for future respondents.
    while (addresses && sequence < through) {
      for (const { entry, sequence: next } of workbookRoomIntervening(store, room, sequence, Math.min(through, sequence + 512))) {
        sequence = next;
        if (entry.checkpoint || entry.draft.worksheetDelta?.after.every(sheet => sheet.id !== sheetId)) { addresses = null; break; }
        for (const edit of entry.draft.positionEdits ?? []) {
          if (!addresses) break;
          const after: (WorkbookAddress | null)[] = addresses.map(address => mapWorkbookPosition(address, edit));
          addresses = after.every((address): address is WorkbookAddress => address !== null) ? after : null;
        }
        if (!addresses) break;
      }
    }
    projected.set(grant.id, { sequence: through, addresses });
    return addresses;
  };
}

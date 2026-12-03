import type { WorkbookAddress, WorkbookCellChange } from "../../../model/types";
import { mapWorkbookPosition } from "../../../structure/positions";
import type { WorkbookPositionEdit } from "../../../structure/types";
import { draftCellKey } from "../../overlay";

/** @returns Tracks which inputs in a mixed batch were authored rather than relocated. */
export function trackWorkbookValidationInputs() {
  const sheets = new Map<string, Map<number, WorkbookAddress>>();

  return {
    /** @param address - Authored input position before any subsequent relocation. */
    write(address: WorkbookAddress): void {
      const cells = sheets.get(address.sheetId) ?? new Map<number, WorkbookAddress>();
      cells.set(draftCellKey(address), address);
      sheets.set(address.sheetId, cells);
    },
    /** @param splice - Edit mapping from the last stage to the current stage. */
    relocate(splice: WorkbookPositionEdit): void {
      const cells = sheets.get(splice.sheetId);
      if (!cells) return;
      const moved = new Map<number, WorkbookAddress>();
      for (const address of cells.values()) {
        const next = mapWorkbookPosition(address, splice);
        if (next) moved.set(draftCellKey(next), next);
      }
      sheets.set(splice.sheetId, moved);
    },
    /** @param sheetId - Worksheet removed by the transaction. */
    remove(sheetId: string): void { sheets.delete(sheetId); },
    /** @param changes - Complete patch. @returns Subset authored by the caller. */
    select(changes: readonly WorkbookCellChange[]): readonly WorkbookCellChange[] {
      return changes.filter(({ address }) => sheets.get(address.sheetId)?.has(draftCellKey(address)));
    }
  };
}

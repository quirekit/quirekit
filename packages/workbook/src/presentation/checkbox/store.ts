import type { WorkbookRange, WorkbookPresentationMetadata, WorkbookSnapshot } from "../../model/types";
import { copyWorkbookCheckboxes } from "./ranges";
import type { WorkbookCheckboxChange } from "./types";

const empty: readonly WorkbookRange[] = Object.freeze([]);

/** @param snapshot - Published workbook checkpoint. @returns Sparse queries and atomic installation. */
export function createWorkbookCheckboxStore(snapshot: WorkbookSnapshot) {
  const sheets = new Map(snapshot.sheets.flatMap(({ id, checkboxes }) =>
    checkboxes?.length ? [[id, copyWorkbookCheckboxes(id, checkboxes)] as const] : []));
  return {
    /** @param sheetId - Worksheet identity. @param target - Optional lookup bounds. @returns Active checkbox areas. */
    list(sheetId: string, target?: WorkbookRange): readonly WorkbookRange[] {
      const index = sheets.get(sheetId);
      if (!target) return index?.ranges ?? empty;
      const found: WorkbookRange[] = [];
      index?.scan(target, range => { found.push(range); return false; });
      return Object.freeze(found);
    },
    /** @param changes - Precondition-checked worksheet patch. @returns A publication step that cannot partially install. */
    stage(changes: readonly WorkbookCheckboxChange[]): () => void {
      const checked = changes.map(({ sheetId, after }) => [sheetId, copyWorkbookCheckboxes(sheetId, after)] as const);
      return () => {
        for (const [sheetId, seal] of checked) {
          if (seal.ranges.length) sheets.set(sheetId, seal);
          else sheets.delete(sheetId);
        }
      };
    },
    /** @param current - Input and other published metadata. @returns Checkpoint containing checkbox coverage. */
    checkpoint<Checkpoint extends WorkbookPresentationMetadata>(current: Checkpoint): Checkpoint {
      return sheets.size ? { ...current, sheets: current.sheets.map(sheet => {
        const checkboxes = sheets.get(sheet.id)?.ranges;
        return checkboxes?.length ? { ...sheet, checkboxes } : sheet;
      }) } : current;
    }
  };
}

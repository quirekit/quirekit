import { WorkbookError } from "../../model/error";
import { workbookRangesOverlap } from "../../model/range";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { copyWorkbookPivotExpansionPoints } from "./hierarchy/catalog";
import { copyWorkbookPivot, maximumWorkbookPivotTables } from "./model";
import { assertWorkbookPivotSlicers } from "./slicer/model";
import type { WorkbookPivotChange, WorkbookPivotTable } from "./types";

/** @param before - Existing pivot or null. @param after - Proposed pivot or null. @returns Serialized state equality. */
export function sameWorkbookPivot(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null): boolean {
  return before === after || JSON.stringify(before) === JSON.stringify(after);
}

/** @param entries - Detached pivots to install. @param worksheets - Directory at the same revision.
 * @returns Readonly catalog after validation of references and exclusivity. */
function validateCatalog(entries: readonly WorkbookPivotTable[], worksheets: readonly WorkbookWorksheetIdentity[]): readonly WorkbookPivotTable[] {
  if (entries.length > maximumWorkbookPivotTables) throw new WorkbookError("resource-limit", "工作簿的数据透视表数量已达上限。");
  const sheets = new Set(worksheets.map(({ id }) => id));
  const names = new Set<string>();
  const ids = new Set<string>();
  const prior: WorkbookPivotTable[] = [];
  for (const entry of entries) {
    const folded = entry.name.toUpperCase();
    if (!sheets.has(entry.source.sheetId) || !sheets.has(entry.output.sheetId) || names.has(folded) || ids.has(entry.id)
      || prior.some(table => workbookRangesOverlap(table.output, entry.output))) {
      throw new WorkbookError("invalid-input", "工作簿包含名称重复、范围相交或来源无效的数据透视表。");
    }
    names.add(folded);
    ids.add(entry.id);
    prior.push(entry);
  }
  if (prior.some(table => table.slicers?.length)) assertWorkbookPivotSlicers(prior, sheets);
  return Object.freeze(prior);
}

/** @param initial - Workbook checkpoint objects. @param worksheets - Initial directory.
 * @returns Validated pivot tables and atomic publication. */
export function createWorkbookPivotStore(initial: readonly WorkbookPivotTable[], worksheets: readonly WorkbookWorksheetIdentity[]) {
  let current = validateCatalog(initial.map(copyWorkbookPivot), worksheets);
  return {
    /** @returns Immutable list for the committed revision. */
    list: () => current,
    /** @param changes - Journal or command changes. @param directory - Final worksheet order.
     * @returns Installation callback, after checking the exact prior revision and new placements. */
    stage(changes: readonly WorkbookPivotChange[], directory: readonly WorkbookWorksheetIdentity[]): () => void {
      const next = new Map(current.map(entry => [entry.id, entry]));
      for (const { id, before, after } of changes) {
        if (!sameWorkbookPivot(before, next.get(id) ?? null) || after && after.id !== id) {
          throw new WorkbookError("operation-conflict", "数据透视表在此操作前已发生变化。");
        }
        if (after) {
          const table = copyWorkbookPivot(after);
          copyWorkbookPivotExpansionPoints(after, table);
          next.set(id, table);
        } else next.delete(id);
      }
      const catalog = validateCatalog([...next.values()], directory);
      return () => { current = catalog; };
    }
  };
}

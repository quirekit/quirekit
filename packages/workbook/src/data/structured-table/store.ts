import { WorkbookError } from "../../model/error";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { copyWorkbookStructuredTables, sameWorkbookStructuredTable } from "./model";
import type { WorkbookStructuredTable, WorkbookStructuredTableChange } from "./types";

/** @param initial - Authored and safely imported tables. @param sheets - Workbook directory.
 * @returns An atomic, revision-owned table catalog. */
export function createWorkbookStructuredTableStore(initial: readonly WorkbookStructuredTable[], sheets: readonly WorkbookWorksheetIdentity[]) {
  let current = copyWorkbookStructuredTables(initial, sheets);
  return {
    /** @returns The immutable definitions at the current revision. */
    list: () => current,
    /** @param changes - Prior and proposed objects. @param directory - Final worksheet identities.
     * @returns Checked table metadata and its installation step. */
    stage(changes: readonly WorkbookStructuredTableChange[], directory: readonly WorkbookWorksheetIdentity[]) {
      const next = new Map(current.map(table => [table.id, table]));
      for (const { id, before, after } of changes) {
        if (!sameWorkbookStructuredTable(next.get(id) ?? null, before) || after && after.id !== id) {
          throw new WorkbookError("operation-conflict", "结构化表已发生变化，请重新读取表的定义。");
        }
        if (after) next.set(id, after);
        else next.delete(id);
      }
      const entries = copyWorkbookStructuredTables([...next.values()], directory);
      return { entries, /** Installs only after all related data and calculation checks pass. */ publish() { current = entries; } };
    }
  };
}

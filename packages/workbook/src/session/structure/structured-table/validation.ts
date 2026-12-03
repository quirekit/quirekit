import type { WorkbookPivotTable } from "../../../data/pivot/types";
import type { WorkbookAutoFilter } from "../../../data/types";
import type { WorkbookDefinedName } from "../../../formula/names/types";
import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import type { WorkbookAddress, WorkbookCell, WorkbookRange } from "../../../model/types";
import type { WorkbookAppearance } from "../../../presentation/types";
import { draftCellKey } from "../../overlay";
import type { WorkbookDraft } from "../../types";

/** @param draft - New definitions and the same transaction's sparse cell and object changes.
 * @param layout - Effective table layout after the edit. @param names - Non-table names in the proposed workbook.
 * @param read - Committed cell input. @param filter - Committed filter. @param pivots - Committed PivotTables.
 * @param merged - Merge geometry at the proposed revision. */
export function assertWorkbookTableDefinitions(draft: WorkbookDraft, layout: WorkbookAppearance | undefined, names: readonly WorkbookDefinedName[],
  read: (address: WorkbookAddress) => WorkbookCell | null, filter: (sheetId: string) => WorkbookAutoFilter | null,
  pivots: readonly WorkbookPivotTable[], merged: (range: WorkbookRange) => boolean): void {
  if (!draft.structuredTableChanges?.length) return;
  const rules = new Map(draft.filterChanges?.map(({ sheetId, after }) => [sheetId, after]));
  const generated = new Map(pivots.map(table => [table.id, table]));
  for (const { id, after } of draft.pivotChanges ?? []) {
    if (after) generated.set(id, after);
    else generated.delete(id);
  }
  const inputs = new Map<string, Map<number, WorkbookCell | null>>();
  for (const { address, after } of draft.changes) {
    const cells = inputs.get(address.sheetId) ?? new Map();
    cells.set(draftCellKey(address), after);
    inputs.set(address.sheetId, cells);
  }
  const used = new Set(names.map(entry => entry.name.toUpperCase()));
  const tableNames = new Map<string, string | undefined>();
  for (const sheet of layout?.sheets.values() ?? []) for (const table of sheet.tables ?? []) {
    const key = table.name.toUpperCase();
    tableNames.set(key, tableNames.has(key) ? undefined : table.id);
  }
  for (const { after } of draft.structuredTableChanges) {
    if (!after) continue;
    const { range, name, id, header, columns } = after;
    const native = layout?.sheets.get(range.sheetId)?.tables ?? [];
    const key = name.toUpperCase();
    if (used.has(key) || tableNames.has(key) && tableNames.get(key) !== id) {
      throw new WorkbookError("invalid-input", "工作簿内已使用该表名或定义名称。");
    }
    const rule = rules.has(range.sheetId) ? rules.get(range.sheetId) : filter(range.sheetId);
    if (merged(range) || rule && workbookRangesOverlap(rule.range, range) || [...generated.values()].some(table => workbookRangesOverlap(table.output, range))
      || native.some(table => table.id !== id && workbookRangesOverlap(table.range, range))) {
      throw new WorkbookError("command-unavailable", "表格范围不能与合并区域、工作表筛选、数据透视表或其他原生表重叠。");
    }
    if (!header) continue;
    for (const [offset, title] of columns.entries()) {
      const address = { sheetId: range.sheetId, row: range.startRow, column: range.startColumn + offset };
      const cells = inputs.get(address.sheetId), key = draftCellKey(address);
      const input = cells?.has(key) ? cells.get(key) : read(address);
      if (input?.kind !== "value" || input.value !== title) throw new WorkbookError("invalid-input", "表头的单元格文字需要与表列定义一致。");
    }
  }
}

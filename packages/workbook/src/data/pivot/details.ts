import { WorkbookError } from "../../model/error";
import { workbookRangeSize } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { workbookPivotKey } from "./cache";
import { compileWorkbookPivot, isWorkbookPivotResultCell } from "./plan";
import { workbookPivotReplacement } from "./report/presentation";
import type { WorkbookPivotTable } from "./types";

/** @param table - Published report with the last successful refresh data. @returns Its exact report plan. */
function compileDetails(table: WorkbookPivotTable) {
  const { output, cache } = table;
  return compileWorkbookPivot(cache, table, { sheetId: output.sheetId, row: output.startRow, column: output.startColumn });
}

/** @param compiled - Report and typed summary access. @param address - Candidate result cell.
 * @returns Row and column slots with a real numeric summary backed by cached records. */
function detailEntries({ plan, read, hasRecords }: ReturnType<typeof compileDetails>, address: WorkbookAddress) {
  const row = plan.rowEntries[address.row - plan.tableRange.startRow - plan.headerRows];
  const column = plan.columnEntries[address.column - plan.output.startColumn - plan.labelColumns];
  if (!row || !column || row.group.heading || row.group.blank || !hasRecords(row.group, column.group)
    || typeof read(row.group, column.group, row.measure ?? column.measure ?? 0) !== "number") return;
  return { row, column };
}

/** @param table - Published report. @param address - Cell from an explicit menu or double-click gesture.
 * @param value - Number visibly stored at that coordinate.
 * @returns Whether a numeric result is backed by a summary, including when a caption can look like a number. */
export function isWorkbookPivotDetailValue(table: WorkbookPivotTable, address: WorkbookAddress, value: number): boolean {
  if (!isWorkbookPivotResultCell(table, address)) return false;
  const display = table.reportPresentation;
  const couldBeReplacement = (display?.empty?.enabled === false && value === 0)
    || workbookPivotReplacement(display?.empty) === value || workbookPivotReplacement(display?.error) === value;
  return !couldBeReplacement || detailEntries(compileDetails(table), address) !== undefined;
}

/** @param table - Exact pivot definition and last successful refresh. @param target - Selected value cell.
 * @returns All matching cached records in source order. */
export function readWorkbookPivotDetails(table: WorkbookPivotTable, target: WorkbookRange) {
  if (table.showDetails === false) throw new WorkbookError("command-unavailable", "此数据透视表已关闭明细查看。");
  const address = { sheetId: target.sheetId, row: target.startRow, column: target.startColumn };
  if (workbookRangeSize(target) !== 1 || !isWorkbookPivotResultCell(table, address)) {
    throw new WorkbookError("invalid-input", "请选择此数据透视表中的一个汇总值单元格。");
  }
  const compiled = compileDetails(table);
  const { plan, member } = compiled;
  const entries = detailEntries(compiled, address);
  if (!entries) throw new WorkbookError("invalid-input", "此单元格没有可展开的汇总明细。");
  const { row, column } = entries;

  // The expanded slot retains each group's prefix independently of the displayed label.
  // Totals have empty prefixes, and the synthetic Values item does not constrain membership.
  const criteria = [
    ...row.group.items.map((value, index) => ({ field: plan.layout.rowFields[index]!, key: workbookPivotKey(value) })),
    ...column.group.items.map((value, index) => ({ field: plan.layout.columnFields[index]!, key: workbookPivotKey(value) }))
  ];
  const records = compiled.records.filter(record => criteria.every(({ field, key }) => workbookPivotKey(member(record, field)) === key));
  if (!records.length) throw new WorkbookError("invalid-input", "此汇总没有匹配的源记录。");
  return records;
}

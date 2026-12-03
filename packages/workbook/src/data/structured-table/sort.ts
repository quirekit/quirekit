import { workbookStructuredTableData } from "../../formula/tables/projection";
import { WorkbookError } from "../../model/error";
import { copyWorkbookSortState, sameWorkbookSortRange, sameWorkbookSortState, workbookSortKeyIndex } from "../sort/state";
import type { WorkbookSortState, WorkbookStructuredTableSorts } from "../sort/types";
import type { WorkbookStructuredTable } from "./types";

/** @param table - Table with its proposed sort metadata. @returns Validated rules scoped to the complete data body. */
export function copyWorkbookStructuredTableSorts(table: Pick<WorkbookStructuredTable, "range" | "header" | "totals" | "sorts" | "showFilter">): WorkbookStructuredTableSorts | undefined {
  if (!table.sorts) return;
  const body = workbookStructuredTableData(table);
  /** @param state - One imported or authored owner. @returns Exact criteria or undefined when absent. */
  function copy(state?: WorkbookSortState): WorkbookSortState | undefined {
    if (!state) return;
    if (!body || state.axis === "column" || !sameWorkbookSortRange(state.range, body)) {
      throw new WorkbookError("invalid-input", "原生表的排序必须覆盖完整数据区，并保留表头和汇总行。");
    }
    return copyWorkbookSortState(state, body.sheetId);
  }
  const direct = copy(table.sorts.table), filter = copy(table.sorts.filter);
  if (filter && !table.showFilter) throw new WorkbookError("invalid-input", "筛选排序需要保留这张表的筛选控件。");
  return direct || filter ? Object.freeze({ ...(direct && { table: direct }), ...(filter && { filter }) }) : undefined;
}

/** @param previous - Prior saved criteria. @param table - New table footprint and filter setting.
 * @returns The criteria that still have valid columns in the resized body. */
export function resizeWorkbookStructuredTableSorts(previous: WorkbookStructuredTableSorts | undefined,
  table: Pick<WorkbookStructuredTable, "range" | "header" | "totals" | "showFilter">): WorkbookStructuredTableSorts | undefined {
  const body = previous && workbookStructuredTableData(table);
  if (!body) return;
  /** @param state - Previous owner and sort direction. @returns The keys whose columns survive. */
  function keep(state?: WorkbookSortState): WorkbookSortState | undefined {
    if (!state || state.axis === "column") return;
    const keys = state.keys.filter(key => {
      const column = workbookSortKeyIndex(key);
      return column >= body!.startColumn && column <= body!.endColumn;
    });
    return keys.length ? { ...state, range: body!, keys } : undefined;
  }
  return { table: keep(previous?.table), filter: table.showFilter ? keep(previous?.filter) : undefined };
}

/** @param before - Previous native criteria. @param after - Successor criteria. @returns Whether both owners are equivalent. */
export function sameWorkbookStructuredTableSorts(before?: WorkbookStructuredTableSorts, after?: WorkbookStructuredTableSorts): boolean {
  return sameWorkbookSortState(before?.table, after?.table) && sameWorkbookSortState(before?.filter, after?.filter);
}

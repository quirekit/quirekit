import { isWorkbookDefinedName } from "../../formula/names/model";
import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangeContains, workbookRangesOverlap } from "../../model/range";
import { indexWorkbookRanges } from "../../model/range-index";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { copyWorkbookAutoFilter, sameWorkbookAutoFilter } from "../filter";
import { copyWorkbookCalculatedColumns, sameWorkbookCalculatedColumns } from "./calculated";
import { copyWorkbookStructuredTableSorts, sameWorkbookStructuredTableSorts } from "./sort";
import { copyWorkbookHiddenTotals, sameWorkbookHiddenTotals } from "./totals";
import type { WorkbookStructuredTable, WorkbookStructuredTableChange } from "./types";

/** Standard SpreadsheetML style used for new tables. */
export const defaultWorkbookStructuredTableStyle = "TableStyleMedium2";

/** @param table - Native rectangle including any totals row. @returns The header and filterable body. */
export function workbookStructuredTableFilterRange({ range, totals }: Pick<WorkbookStructuredTable, "range" | "totals">) {
  return totals ? { ...range, endRow: range.endRow - 1 } : range;
}

/** @param title - Proposed table heading. @returns Whether it can be represented without editing its text. */
export function isWorkbookTableHeading(title: unknown): title is string {
  return typeof title === "string" && Boolean(title.trim()) && title.length <= 255;
}

/** @param original - Exact authored or imported table. @returns An immutable and validated definition. */
export function copyWorkbookStructuredTable(original: WorkbookStructuredTable): WorkbookStructuredTable {
  const { id, name, range, columns, header, totals, showFilter } = original;
  validateWorkbookRange(range);
  if (typeof id !== "string" || !/^[A-Z0-9_.:-]{1,128}$/iu.test(id) || typeof name !== "string" || !isWorkbookDefinedName(name)
    || typeof header !== "boolean" || typeof totals !== "boolean" || typeof showFilter !== "boolean" || showFilter && !header
    || Number(header) + Number(totals) > range.endRow - range.startRow + 1 || !Array.isArray(columns)
    || columns.length !== range.endColumn - range.startColumn + 1 || !columns.every(isWorkbookTableHeading)
    || new Set(columns.map(column => column.toUpperCase())).size !== columns.length) {
    throw new WorkbookError("invalid-input", "结构化表需要有效的表名、矩形和唯一的文字列标题。");
  }
  const filter = original.filter && copyWorkbookAutoFilter(original.filter);
  if (filter) {
    const scope = workbookStructuredTableFilterRange(original);
    if (!showFilter || !workbookRangeContains(scope, filter.range) || !workbookRangeContains(filter.range, scope)) {
      throw new WorkbookError("invalid-input", "筛选范围须包含原生表的表头和数据行。");
    }
  }
  const sorts = copyWorkbookStructuredTableSorts(original);
  const hiddenTotals = copyWorkbookHiddenTotals(original);
  const calculatedColumns = copyWorkbookCalculatedColumns(original);
  return Object.freeze({ id, name, range: Object.freeze({ ...range }), columns: Object.freeze([...columns]), header, totals, showFilter,
    ...(filter?.columns.length && { filter }), ...(sorts && { sorts }), ...(hiddenTotals && { hiddenTotals }), ...(calculatedColumns && { calculatedColumns }) });
}

/** @param original - Current table or null. @param next - Proposed table or null. @returns Whether their authored definitions match. */
export function sameWorkbookStructuredTable(original: WorkbookStructuredTable | null, next: WorkbookStructuredTable | null): boolean {
  return sameWorkbookStructuredTableLayout(original, next) && sameWorkbookStructuredTableSorts(original?.sorts, next?.sorts)
    && sameWorkbookHiddenTotals(original?.hiddenTotals, next?.hiddenTotals)
    && sameWorkbookCalculatedColumns(original?.calculatedColumns, next?.calculatedColumns);
}

/** @param original - Current table or null. @param next - Proposed table or null.
 * @returns Whether the layout, filter state and formula bindings stay the same. */
export function sameWorkbookStructuredTableLayout(original: WorkbookStructuredTable | null, next: WorkbookStructuredTable | null): boolean {
  if (original === next) return true;
  if (!original || !next || original.id !== next.id || original.name !== next.name || original.header !== next.header
    || original.totals !== next.totals || original.showFilter !== next.showFilter || original.columns.length !== next.columns.length) return false;
  const { range, columns } = original;
  return range.sheetId === next.range.sheetId && range.startRow === next.range.startRow && range.startColumn === next.range.startColumn
    && range.endRow === next.range.endRow && range.endColumn === next.range.endColumn
    && columns.every((title, index) => title === next.columns[index]) && sameWorkbookAutoFilter(original.filter, next.filter);
}

/** @param changes - Published table differences. @returns The updates that affect layout or calculation. */
export function workbookStructuredTableLayoutChanges(changes: readonly WorkbookStructuredTableChange[] = []): readonly WorkbookStructuredTableChange[] {
  return changes.filter(({ before, after }) => !sameWorkbookStructuredTableLayout(before, after));
}

/** @param tables - Canonical table list. @param directory - Existing worksheet identities at the same revision.
 * @returns A detached catalog with disjoint tables and unique identities. */
export function copyWorkbookStructuredTables(tables: readonly WorkbookStructuredTable[], directory: readonly Pick<WorkbookWorksheetIdentity, "id">[]) {
  const entries = tables.map(copyWorkbookStructuredTable);
  const sheets = new Set(directory.map(sheet => sheet.id));
  const names = new Set<string>(), ids = new Set<string>();
  const grouped = new Map<string, WorkbookStructuredTable[]>();
  for (const entry of entries) {
    const { id, range, name } = entry;
    const key = name.toUpperCase();
    if (ids.has(id) || names.has(key) || !sheets.has(range.sheetId)) throw new WorkbookError("invalid-input", "结构化表的名称或标识重复，或工作表已不存在。");
    ids.add(id);
    names.add(key);
    const local = grouped.get(range.sheetId) ?? [];
    local.push(entry);
    grouped.set(range.sheetId, local);
  }
  for (const local of grouped.values()) {
    const search = indexWorkbookRanges(local.sort((a, b) => a.range.startRow - b.range.startRow), entry => entry.range);
    if (local.some(entry => search(entry.range, other => entry !== other && workbookRangesOverlap(entry.range, other.range)))) {
      throw new WorkbookError("invalid-input", "结构化表的范围不能相交。");
    }
  }
  return Object.freeze(entries);
}

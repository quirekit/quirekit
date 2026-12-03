import { v4 as uuidv4 } from "uuid";
import { copyWorkbookAutoFilter, relocateWorkbookAutoFilter } from "../../../data/filter/rules";
import { workbookStructuredTableFilterRange } from "../../../data/structured-table/model";
import type { WorkbookStructuredTable } from "../../../data/structured-table/types";
import type { WorkbookAutoFilter } from "../../../data/types";
import { WorkbookError } from "../../../model/error";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookAxisSplice } from "../../../structure/types";
import { copyWorkbookNamedViewSort, reconcileWorkbookNamedViewSort, relocateWorkbookNamedViewSort } from "./sort";
import type { WorkbookNamedSheetView, WorkbookNamedViewAction, WorkbookNamedViewFilter } from "./types";

export const maximumWorkbookNamedViews = 256;
export const maximumWorkbookNamedViewNameLength = 127;
export const maximumWorkbookNamedViewFilters = 128;
export const workbookNamedViewIdPattern = "^[0-9A-Fa-f]{8}(?:-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}$";
const idPattern = new RegExp(workbookNamedViewIdPattern, "u");

/** @param name - Proposed display name. @returns Whether it can be stored as an Excel sheet view name. */
export function isWorkbookNamedViewName(name: string): boolean {
  return typeof name === "string" && name.length > 0 && name.length <= maximumWorkbookNamedViewNameLength
    && name === name.trim() && !/[;\p{Cc}]/u.test(name) && !name.toLowerCase().startsWith("_xlnsv.");
}

/** @param range - Worksheet or table filter bounds. @returns The persisted position within its owner. */
function namedViewBounds({ startRow, endRow, startColumn, endColumn }: WorkbookNamedViewFilter["range"]): WorkbookNamedViewFilter["range"] {
  return Object.freeze({ startRow, endRow, startColumn, endColumn });
}

/** @param views - Definitions supplied by a checkpoint. @returns Validated immutable definitions or undefined for an empty catalog. */
export function copyWorkbookNamedViews(views: readonly WorkbookNamedSheetView[] | undefined): readonly WorkbookNamedSheetView[] | undefined {
  if (!views?.length) return;
  if (views.length > maximumWorkbookNamedViews || new Set(views.map(view => view.id.toLowerCase())).size !== views.length
    || new Set(views.map(view => view.name.toUpperCase())).size !== views.length) {
    throw new WorkbookError("invalid-input", "工作表最多保存 256 个互不重名的视图。");
  }
  return Object.freeze(views.map(({ id, name, filters }) => {
    if (!idPattern.test(id) || !isWorkbookNamedViewName(name) || filters.length > maximumWorkbookNamedViewFilters
      || new Set(filters.map(filter => filter.tableId)).size !== filters.length) {
      throw new WorkbookError("invalid-input", "命名视图需要有效的名称、ID 和互不重复的筛选区域。");
    }
    return Object.freeze({ id: id.toLowerCase(), name, filters: Object.freeze(filters.map(({ range, columns, tableId, sort }) => {
      if (tableId !== undefined && (typeof tableId !== "string" || !tableId || tableId.length > 128)) {
        throw new WorkbookError("invalid-input", "命名视图的表 ID 无效。");
      }
      const filter = copyWorkbookAutoFilter({
        range: { ...namedViewBounds(range), sheetId: "named-view" }, columns: columns.map(({ column, rule }) => ({ column, rule })), hiddenRows: []
      });
      return Object.freeze({ ...(tableId !== undefined && { tableId }), range: namedViewBounds(filter.range), columns: filter.columns,
        ...(sort && { sort: copyWorkbookNamedViewSort(sort, filter.range) }) });
    })) });
  }));
}

/** @param before - Previous definitions. @param after - Proposed definitions. @returns Whether there is any change to store. */
export function sameWorkbookNamedViews(before?: readonly WorkbookNamedSheetView[], after?: readonly WorkbookNamedSheetView[]): boolean {
  return before === after || JSON.stringify(before ?? []) === JSON.stringify(after ?? []);
}

/** @param sheetId - The sheet defining these filters. @param ordinary - Draft sheet AutoFilter.
 * @param tables - Editable native tables. @returns Current filter range for each supported owner. */
export function workbookNamedViewOwners(sheetId: string, ordinary: WorkbookAutoFilter | null | undefined,
  tables: Iterable<WorkbookStructuredTable>): ReadonlyMap<string | undefined, WorkbookRange> {
  const owners = new Map<string | undefined, WorkbookRange>();
  if (ordinary && !ordinary.advanced) owners.set(undefined, ordinary.range);
  for (const table of tables) if (table.range.sheetId === sheetId && table.showFilter) {
    owners.set(table.id, workbookStructuredTableFilterRange(table));
  }
  return owners;
}

/** @param scope - Saved override. @param owner - Current filter range.
 * @returns Whether the same header and columns still own these conditions. */
export function workbookNamedViewFilterMatches(scope: WorkbookNamedViewFilter["range"], owner?: WorkbookRange): owner is WorkbookRange {
  return Boolean(owner && scope.startRow === owner.startRow && scope.startColumn === owner.startColumn
    && scope.endColumn === owner.endColumn);
}

/** @param views - Definitions from before the structural edit. @param owners - Filter owners at the new revision.
 * @returns Current ranges with removed or replaced filter owners detached. */
export function reconcileWorkbookNamedViews(views: readonly WorkbookNamedSheetView[],
  owners: ReadonlyMap<string | undefined, WorkbookRange>): readonly WorkbookNamedSheetView[] {
  let changed = false;
  const reconciled = views.map(view => {
    const filters = view.filters.flatMap(filter => {
      const owner = owners.get(filter.tableId);
      if (!owner || (filter.tableId === undefined
        ? !workbookNamedViewFilterMatches(filter.range, owner) : owner.startRow !== filter.range.startRow)) return [];
      if (workbookNamedViewFilterMatches(filter.range, owner) && owner.endRow === filter.range.endRow) return [filter];
      const columns = filter.columns.filter(({ column }) => column >= owner.startColumn && column <= owner.endColumn);
      return [{ ...filter, range: namedViewBounds(owner), columns, sort: reconcileWorkbookNamedViewSort(filter.sort, owner) }];
    });
    if (view.filters.length === filters.length && filters.every((filter, i) => filter === view.filters[i])) return view;
    changed = true;
    return { ...view, filters };
  });
  return changed ? reconciled : views;
}

/** @param views - Definitions on the edited sheet. @param splice - One validated axis change.
 * @returns Defined conditions relocated with their filter headers. */
export function relocateWorkbookNamedViews(views: readonly WorkbookNamedSheetView[] | undefined,
  splice: WorkbookAxisSplice): readonly WorkbookNamedSheetView[] | undefined {
  return views?.map(view => ({ ...view, filters: view.filters.flatMap(filter => {
    const range = { ...filter.range, sheetId: splice.sheetId };
    const relocated = relocateWorkbookAutoFilter({ range, columns: filter.columns, hiddenRows: [] }, splice);
    return relocated ? [{ ...filter, range: namedViewBounds(relocated.range), columns: relocated.columns,
      sort: relocateWorkbookNamedViewSort(filter.sort, range, splice) }] : [];
  }) }));
}

/** @param views - Definitions on the original sheet. @returns Independent identities for the duplicated sheet. */
export function duplicateWorkbookNamedViews(views?: readonly WorkbookNamedSheetView[]): readonly WorkbookNamedSheetView[] | undefined {
  return views?.map(view => ({ ...view, id: uuidv4() }));
}

/** @param views - Definitions in the current draft. @param action - Validated command.
 * @param owners - Active filters that may accept rules. @returns Candidate catalog after the command. */
export function editWorkbookNamedViews(views: readonly WorkbookNamedSheetView[], action: WorkbookNamedViewAction,
  owners: ReadonlyMap<string | undefined, WorkbookRange>): readonly WorkbookNamedSheetView[] {
  const id = action.id?.toLowerCase();
  const before = id && views.find(view => view.id === id);
  if (id !== undefined && !before) throw new WorkbookError("invalid-input", "找不到当前工作表中的命名视图。");
  if (action.action === "delete") return views.filter(view => view.id !== id);
  if (action.action === "rename") return views.map(view => view === before ? { ...view, name: action.name } : view);
  for (const filter of action.filters) {
    const owner = owners.get(filter.tableId);
    if (!workbookNamedViewFilterMatches(filter.range, owner) || filter.range.endRow !== owner.endRow) {
      throw new WorkbookError("invalid-input", "请使用当前普通筛选或原生表的完整筛选范围。");
    }
  }
  const next = { id: id ?? uuidv4(), name: action.name, filters: action.filters };
  return before ? views.map(view => view === before ? next : view) : [...views, next];
}

import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../../../model/error";
import { copyWorkbookDrawingAnchor } from "../../../presentation/drawing/anchor";
import type { WorkbookPivotTable, WorkbookPivotCache } from "../types";
import type { WorkbookPivotSlicer, WorkbookPivotSlicerView } from "./types";

/** Maximum number of interactive views in one workbook. */
export const maximumWorkbookPivotSlicerViews = 128;

const cachedSignatures = new WeakMap<WorkbookPivotCache, string>();

/** @param cache - Committed source records. @returns Stable content of the ordinary cache. */
function cacheSignature(cache: WorkbookPivotCache): string {
  const existing = cachedSignatures.get(cache);
  if (existing !== undefined) return existing;
  const signature = JSON.stringify(cache);
  if (Object.isFrozen(cache)) cachedSignatures.set(cache, signature);
  return signature;
}

/** @param first - Primary report. @param second - Potential connection.
 * @returns Whether both reports can use a single native cache. */
export function sameWorkbookPivotSlicerSource(first: WorkbookPivotTable, second: WorkbookPivotTable): boolean {
  const a = first.source, b = second.source;
  return a.sheetId === b.sheetId && a.startRow === b.startRow && a.endRow === b.endRow
    && a.startColumn === b.startColumn && a.endColumn === b.endColumn
    && (first.cache === second.cache || cacheSignature(first.cache) === cacheSignature(second.cache))
    && JSON.stringify([first.calculatedFields, first.dateGroups, first.numberGroups, first.memberGroups])
      === JSON.stringify([second.calculatedFields, second.dateGroups, second.numberGroups, second.memberGroups]);
}

/** @param table - Target report. @param field - Original source offset. @returns Settings for that raw dimension. */
export function workbookPivotSlicerFieldSettings(table: WorkbookPivotTable, field: number) {
  return table.fieldSettings?.find(entry => entry.field === field && entry.level === undefined && entry.memberLevel === undefined);
}

/** @param table - A candidate report. @param field - Original source offset.
 * @returns Whether this column can share manual member filtering. */
export function canUseWorkbookPivotSlicerField(table: WorkbookPivotTable, field: number): boolean {
  if (!Number.isInteger(field) || field < 0 || field >= table.cache.fields.length
    || [table.filters, table.dateGroups, table.numberGroups, table.memberGroups].some(fields => fields?.some(entry => entry.field === field))) return false;
  const filter = workbookPivotSlicerFieldSettings(table, field)?.filter;
  return filter === undefined || filter.kind === "members";
}

/** @param view - Candidate worksheet view. @returns Detached validated geometry and presentation. */
export function copyWorkbookPivotSlicerView(view: WorkbookPivotSlicerView): WorkbookPivotSlicerView {
  const caption = view.caption?.trim();
  const { columns, rowHeight } = view;
  if (!validateUuid(view.id) || caption !== undefined && (!caption || caption.length > 255 || /[\u0000-\u001f]/u.test(caption))
    || columns !== undefined && (!Number.isInteger(columns) || columns < 1 || columns > 128)
    || rowHeight !== undefined && (!Number.isFinite(rowHeight) || rowHeight <= 0 || rowHeight > 1000)) {
    throw new WorkbookError("invalid-input", "切片器的名称或视图设置无效。");
  }
  return Object.freeze({ id: view.id.toLowerCase(), anchor: copyWorkbookDrawingAnchor(view.anchor),
    ...(caption && { caption }), ...(columns && columns !== 1 && { columns }),
    ...(rowHeight && { rowHeight: Math.round(rowHeight * 9525) / 9525 }) });
}

/** @param slicer - Candidate group. @returns Detached validated definition. */
export function copyWorkbookPivotSlicer(slicer: WorkbookPivotSlicer): WorkbookPivotSlicer {
  if (!validateUuid(slicer.id) || !Number.isInteger(slicer.field) || slicer.field < 0
    || !slicer.reports.length || slicer.reports.length > maximumWorkbookPivotSlicerViews
    || !slicer.views.length || slicer.views.length > maximumWorkbookPivotSlicerViews
    || slicer.reports.some(id => !validateUuid(id))) {
    throw new WorkbookError("invalid-input", "切片器需要源字段、连接的透视表和工作表位置。");
  }
  const reports = slicer.reports.map(id => id.toLowerCase());
  const views = slicer.views.map(copyWorkbookPivotSlicerView);
  if (new Set(reports).size !== reports.length || new Set(views.map(view => view.id)).size !== views.length) {
    throw new WorkbookError("invalid-input", "切片器包含重复的报表或视图。");
  }
  return Object.freeze({ id: slicer.id.toLowerCase(), field: slicer.field, reports: Object.freeze(reports), views: Object.freeze(views) });
}

/** @param tables - Complete catalog at one revision. @param sheets - Current worksheet IDs.
 * Checks connection and view ownership after all mutations in a transaction. */
export function assertWorkbookPivotSlicers(tables: Iterable<WorkbookPivotTable>, sheets: ReadonlySet<string>): void {
  const directory = new Map([...tables].map(table => [table.id, table]));
  const groupIds = new Set<string>(), viewIds = new Set<string>(), connected = new Set<string>();
  for (const table of directory.values()) for (const slicer of table.slicers ?? []) {
    const { id, field, reports, views } = slicer;
    if (groupIds.has(id) || reports[0] !== table.id) throw new WorkbookError("invalid-input", "工作簿中的切片器标识或归属无效。");
    groupIds.add(id);
    const filter = JSON.stringify(workbookPivotSlicerFieldSettings(table, field)?.filter);
    for (const report of reports) {
      const linked = directory.get(report);
      const key = report + ":" + field;
      if (!linked || connected.has(key) || !canUseWorkbookPivotSlicerField(linked, field) || !sameWorkbookPivotSlicerSource(table, linked)
        || JSON.stringify(workbookPivotSlicerFieldSettings(linked, field)?.filter) !== filter) {
        throw new WorkbookError("invalid-input", "切片器连接需要同源、缓存一致和可共享的字段筛选。");
      }
      connected.add(key);
    }
    for (const view of views) {
      if (viewIds.has(view.id) || !sheets.has(view.anchor.sheetId)) throw new WorkbookError("invalid-input", "切片器视图重复或所属工作表不存在。");
      viewIds.add(view.id);
    }
    if (viewIds.size > maximumWorkbookPivotSlicerViews) throw new WorkbookError("resource-limit", "工作簿的切片器视图数量已达上限。");
  }
}

import { WorkbookError } from "../../../model/error";
import { workbookPivotKey } from "../cache";
import type { WorkbookPivotCache, WorkbookPivotLayout, WorkbookPivotValue } from "../types";
import { compileWorkbookPivotLabelFilter } from "./labels";
import { selectWorkbookPivotMeasureGroups } from "./measure/rules";
import type { createWorkbookPivotMeasureScorer } from "./measure/scores";
import { isWorkbookPivotMeasureFilter } from "./measure/settings";
import type { WorkbookPivotFieldFilter, WorkbookPivotMeasureFilter, WorkbookPivotMemberReader, WorkbookPivotRecord } from "./types";

/** @param filter - One field's validated selection. @returns Whether a projected item is included. */
function compileFieldFilter(filter: Exclude<WorkbookPivotFieldFilter, WorkbookPivotMeasureFilter>): (value: WorkbookPivotValue) => boolean {
  if (filter.kind === "label") return compileWorkbookPivotLabelFilter(filter);
  const items = new Set(filter.items.map(workbookPivotKey));
  return value => items.has(workbookPivotKey(value)) === (filter.mode === "include");
}

/** @param cache - Source rows at the last refresh. @param layout - Layout in the native, expanded field space.
 * @param member - Resolves a raw or grouped item. @param scorer - Bounded raw summary lookup.
 * @returns The common row set for results and drill-down, plus members needed only for axis labels. */
export function filterWorkbookPivotRecords(cache: WorkbookPivotCache, layout: WorkbookPivotLayout,
  member: WorkbookPivotMemberReader, scorer: ReturnType<typeof createWorkbookPivotMeasureScorer>) {
  const chosen = layout.filters.flatMap(({ field, equals }) => equals === undefined ? [] : [{ field, key: workbookPivotKey(equals) }]);
  for (const { field, key } of chosen) {
    if (!cache.records.some(record => workbookPivotKey(record[field]!) === key)) {
      throw new WorkbookError("invalid-input", "数据透视表的筛选项已不在数据源中。");
    }
  }
  const manual = (layout.fieldSettings ?? []).flatMap(({ field, filter }) =>
    filter && !isWorkbookPivotMeasureFilter(filter) ? [{ field, matches: compileFieldFilter(filter) }] : []);
  const axes = new Set([...layout.rowFields, ...layout.columnFields]);
  const external = manual.filter(({ field }) => !axes.has(field));
  const fixed = manual.filter(({ field }) => axes.has(field));
  // Source selections define the input for both axes, including the fallback label candidates when their intersection is empty.
  const pageRecords = chosen.length || external.length ? cache.records.filter(record =>
    chosen.every(({ field, key }) => workbookPivotKey(record[field]!) === key)
    && external.every(({ field, matches }) => matches(record[field]!))) : cache.records;
  let records = fixed.length ? pageRecords.filter(record => fixed.every(({ field, matches }) => matches(member(record, field)))) : pageRecords;

  /** @param axis - Native dimension indexes. @returns Label candidates when the static intersection is empty. */
  function remaining(axis: readonly number[]): readonly WorkbookPivotRecord[] {
    if (records.length) return records;
    if (!axis.length) return [];
    const own = fixed.filter(({ field }) => axis.includes(field));
    return own.length ? pageRecords.filter(record => own.every(({ field, matches }) => matches(member(record, field)))) : pageRecords;
  }
  let rowMembers = remaining(layout.rowFields), columnMembers = remaining(layout.columnFields);

  // Measured rules consume the current intersection in authoring order.
  // Apply the resulting prefix mask only to its own axis labels. This keeps
  // headings on the opposite axis even when all their cross-tab values are empty.
  for (const { field, filter } of layout.fieldSettings ?? []) {
    if (!isWorkbookPivotMeasureFilter(filter)) continue;
    const rows = layout.rowFields.includes(field), axis = rows ? layout.rowFields : layout.columnFields;
    const { scores, key } = scorer.summarize(records, axis.slice(0, axis.indexOf(field) + 1), filter.measure);
    const retained = selectWorkbookPivotMeasureGroups(scores, filter);
    /** @param record - Cached source record. @returns Whether the field's prefix survived the condition. */
    const include = (record: WorkbookPivotRecord) => retained.has(key(record));
    const prior = records;
    records = prior.filter(include);
    if (rows) rowMembers = prior === rowMembers ? records : rowMembers.filter(include);
    else columnMembers = prior === columnMembers ? records : columnMembers.filter(include);
  }
  return { records, rowMembers: rowMembers === records ? [] : rowMembers, columnMembers: columnMembers === records ? [] : columnMembers };
}

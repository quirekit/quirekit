import { WorkbookError } from "../../../model/error";
import { copyWorkbookPivotValue, maximumWorkbookPivotCells, workbookPivotKey } from "../cache";
import { copyWorkbookPivotAxisFieldRef, workbookPivotAxisFieldKey, workbookPivotAxisFields } from "../hierarchy/fields";
import type { WorkbookPivotAxisFieldRef } from "../hierarchy/types";
import type { WorkbookPivotLayout } from "../types";
import { copyWorkbookPivotFieldSort, copyWorkbookPivotMeasureFilter, isWorkbookPivotMeasureFilter } from "./measure/settings";
import type { WorkbookPivotFieldFilter, WorkbookPivotFieldSettings, WorkbookPivotLabelOperator } from "./types";

/** Label operators available to the workbook, native codec and authoring surfaces. */
export const workbookPivotLabelOperators = [
  "equal", "notEqual", "beginsWith", "notBeginsWith", "endsWith", "notEndsWith", "contains", "notContains",
  "greaterThan", "greaterThanOrEqual", "lessThan", "lessThanOrEqual", "between", "notBetween"
] as const satisfies readonly WorkbookPivotLabelOperator[];

/** Maximum length of an Office caption filter operand. */
export const workbookPivotLabelLimit = 255;

/** @param layout - Canonical layout with the validated grouping definitions.
 * @returns Effective dimensions available on the two grouping axes. */
function groupedFieldKeys(layout: WorkbookPivotLayout): ReadonlySet<string> {
  return new Set([layout.rowFields, layout.columnFields].flatMap(axis => workbookPivotAxisFields(layout, axis).map(workbookPivotAxisFieldKey)));
}

/** @param layout - Current placements. @param sourceFieldCount - Cached source width. @param ref - Candidate field.
 * @returns Whether this field can filter original records independently of the axes. */
export function isWorkbookPivotSourceMemberField(layout: WorkbookPivotLayout, sourceFieldCount: number, ref: WorkbookPivotAxisFieldRef): boolean {
  const { field, level, memberLevel } = ref;
  return level === undefined && memberLevel === undefined && Number.isInteger(field) && field >= 0 && field < sourceFieldCount
    && !layout.rowFields.includes(field) && !layout.columnFields.includes(field) && !layout.filters.some(entry => entry.field === field);
}

/** @param layout - Current layout. @param sourceFieldCount - Cached source width.
 * @param settings - Preferences before a layout change. @param previous - Earlier layout when retaining choices.
 * @returns Axis preferences and source member selections that still refer to the same items. */
export function retainWorkbookPivotFieldSettings(layout: WorkbookPivotLayout, sourceFieldCount: number,
  settings: readonly WorkbookPivotFieldSettings[] = [], previous?: WorkbookPivotLayout) {
  if (!settings.length) return settings;
  const fields = groupedFieldKeys(layout);
  const priorIntervals = new Set(previous?.numberGroups?.map(({ field }) => field));
  const intervals = new Set(layout.numberGroups?.map(({ field }) => field));
  return settings.flatMap(entry => {
    const { field, filter, sort } = entry;
    const retained = previous && filter?.kind === "members" && priorIntervals.has(field) !== intervals.has(field) ? undefined : filter;
    if (fields.has(workbookPivotAxisFieldKey(entry))) return retained || sort ? [{ ...entry, filter: retained }] : [];
    if (retained?.kind === "members" && isWorkbookPivotSourceMemberField(layout, sourceFieldCount, entry)) return [{ field, filter: retained }];
    return [];
  });
}

/** @param filter - Proposed filter. @param measures - Number of values. @returns Validated and detached criteria. */
function copyFilter(filter: WorkbookPivotFieldFilter, measures: number): WorkbookPivotFieldFilter {
  if (isWorkbookPivotMeasureFilter(filter)) return copyWorkbookPivotMeasureFilter(filter, measures);
  if (filter.kind === "members" && (filter.mode === "include" || filter.mode === "exclude") && filter.items.length <= maximumWorkbookPivotCells) {
    const typed = new Map(filter.items.map(item => [workbookPivotKey(item), copyWorkbookPivotValue(item)]));
    const items = Object.freeze([...typed.keys()].sort().map(key => typed.get(key)!));
    return Object.freeze({ kind: filter.kind, mode: filter.mode, items });
  }
  if (filter.kind === "label") {
    const { operator, first, second } = filter;
    const range = operator === "between" || operator === "notBetween";
    if (workbookPivotLabelOperators.includes(operator) && typeof first === "string" && first.length <= workbookPivotLabelLimit
      && (range ? typeof second === "string" && second.length <= workbookPivotLabelLimit : second === undefined)) {
      return Object.freeze({ kind: filter.kind, operator, first, ...(second !== undefined && { second }) });
    }
  }
  throw new WorkbookError("invalid-input", "请选择有效的透视表筛选项或标签条件。");
}

/** @param layout - Canonical field placements. @param sourceFieldCount - Cached source width.
 * @returns Bounded, unique and detached field settings. */
export function copyWorkbookPivotFieldSettings(layout: WorkbookPivotLayout, sourceFieldCount: number): readonly WorkbookPivotFieldSettings[] {
  const settings = layout.fieldSettings ?? [];
  if (!settings.length) return settings;
  const fields = groupedFieldKeys(layout);
  const used = new Set<string>();
  let members = 0;
  const copy = settings.flatMap(entry => {
    const { filter, sort } = entry;
    const key = workbookPivotAxisFieldKey(entry);
    members += filter?.kind === "members" ? filter.items.length : 0;
    const sourceMembers = filter?.kind === "members" && sort === undefined && isWorkbookPivotSourceMemberField(layout, sourceFieldCount, entry);
    if ((!fields.has(key) && !sourceMembers) || used.has(key) || members > maximumWorkbookPivotCells) {
      throw new WorkbookError("invalid-input", "透视表的成员筛选与排序需要有效且唯一的字段。");
    }
    used.add(key);
    return filter || sort !== undefined ? [Object.freeze({ ...copyWorkbookPivotAxisFieldRef(entry),
      ...(filter && { filter: copyFilter(filter, layout.values.length) }),
      ...(sort !== undefined && { sort: copyWorkbookPivotFieldSort(sort, layout.values.length) }) })] : [];
  });
  const measured = copy.filter(({ filter }) => isWorkbookPivotMeasureFilter(filter));
  const fixed = copy.filter(({ filter }) => !isWorkbookPivotMeasureFilter(filter))
    .sort((left, right) => left.field - right.field || (left.level ?? "").localeCompare(right.level ?? "")
      || (left.memberLevel ?? 1) - (right.memberLevel ?? 1));
  return Object.freeze([...fixed, ...measured]);
}

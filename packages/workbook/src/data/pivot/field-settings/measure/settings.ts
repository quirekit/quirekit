import { WorkbookError } from "../../../../model/error";
import { workbookRows } from "../../../../model/range";
import type { WorkbookPivotLayout, WorkbookPivotMeasure, WorkbookPivotTable } from "../../types";
import type { WorkbookPivotFieldFilter, WorkbookPivotFieldSettings, WorkbookPivotFieldSort, WorkbookPivotMeasureFilter, WorkbookPivotValueOperator } from "../types";

/** Numeric comparisons available in a PivotTable value filter. */
export const workbookPivotValueOperators = [
  "equal", "notEqual", "greaterThan", "greaterThanOrEqual", "lessThan", "lessThanOrEqual", "between", "notBetween"
] as const satisfies readonly WorkbookPivotValueOperator[];

/** @param filter - Candidate field condition. @returns Whether evaluation depends on the selected measure and preceding filters. */
export function isWorkbookPivotMeasureFilter(filter: WorkbookPivotFieldFilter | null | undefined): filter is WorkbookPivotMeasureFilter {
  return filter?.kind === "value" || filter?.kind === "rank";
}

/** @param measure - Zero-based value-area position. @param count - Number of measures.
 * @returns Whether it references a placed value. */
function validMeasure(measure: number, count: number): boolean {
  return Number.isInteger(measure) && measure >= 0 && measure < count;
}

/** @param filter - Untrusted condition. @param count - Number of available measures. @returns A checked and detached condition. */
export function copyWorkbookPivotMeasureFilter(filter: WorkbookPivotMeasureFilter, count: number): WorkbookPivotMeasureFilter {
  if (validMeasure(filter.measure, count)) {
    if (filter.kind === "value") {
      const { measure, operator, first, second } = filter;
      const between = operator === "between" || operator === "notBetween";
      if (workbookPivotValueOperators.includes(operator) && Number.isFinite(first)
        && (between ? second !== undefined && Number.isFinite(second) && first <= second : second === undefined)) {
        return Object.freeze({ kind: filter.kind, measure, operator, first, ...(between && { second }) });
      }
    } else {
      const { measure, order, unit, count } = filter;
      if ((order === "top" || order === "bottom") && Number.isFinite(count) && count > 0 && (
        unit === "items" && Number.isInteger(count) && count <= workbookRows || unit === "percent" && count <= 100 || unit === "sum"
      )) return Object.freeze({ kind: filter.kind, measure, order, unit, count });
    }
  }
  throw new WorkbookError("invalid-input", "请选择值字段及有效的数值条件或排名范围。");
}

/** @param sort - Candidate sort setting. @param count - Number of measures. @returns A checked sort with measure identity. */
export function copyWorkbookPivotFieldSort(sort: WorkbookPivotFieldSort, count: number): WorkbookPivotFieldSort {
  if (sort === "asc" || sort === "desc") return sort;
  if (sort && (sort.direction === "asc" || sort.direction === "desc") && validMeasure(sort.measure, count)) {
    return Object.freeze({ measure: sort.measure, direction: sort.direction });
  }
  throw new WorkbookError("invalid-input", "请选择有效的透视字段排序方式。");
}

/** @param before - Published layout with the old values. @param after - Revised values placement.
 * @returns A mapping from the original measure slots to the retained summaries. */
function mapMeasureSlots(before: WorkbookPivotTable, after: WorkbookPivotLayout): ReadonlyMap<number, number> {
  const width = before.cache.fields.length;
  /** @param layout - Original or revised value definitions. @param measure - One placed aggregate.
   * @returns Identity of its raw column or calculated definition. */
  function source(layout: WorkbookPivotLayout, measure: WorkbookPivotMeasure): number | string | undefined {
    return measure.field < width ? measure.field : layout.calculatedFields?.[measure.field - width]?.name.toUpperCase();
  }
  const previousSources = before.values.map(item => source(before, item));
  const nextSources = after.values.map(item => source(after, item));
  const result = new Map<number, number>(), occupied = new Set<number>();

  /** @param same - Required agreement beyond the source identity. */
  function pair(same: (old: number, next: number) => boolean): void {
    before.values.forEach((_, index) => {
      if (result.has(index)) return;
      const next = nextSources.findIndex((key, slot) => key !== undefined && key === previousSources[index]
        && !occupied.has(slot) && same(index, slot));
      if (next < 0) return;
      result.set(index, next);
      occupied.add(next);
    });
  }
  pair((old, next) => {
    const caption = before.values[old]!.caption;
    return caption !== undefined && caption.toUpperCase() === after.values[next]!.caption?.toUpperCase();
  });
  pair((old, next) => before.values[old]!.aggregate === after.values[next]!.aggregate
    && JSON.stringify(before.values[old]!.display) === JSON.stringify(after.values[next]!.display));
  pair((old, next) => before.values[old]!.aggregate === after.values[next]!.aggregate);
  // A change of aggregate may retain an unambiguous single value sourced from
  // that field. A replacement among multiple summaries is a different choice.
  pair((old, next) => previousSources.filter(key => key === previousSources[old]).length === 1
    && nextSources.filter(key => key === nextSources[next]).length === 1);
  return result;
}

/** @param entries - Retained axis field settings. @param before - Source report. @param after - Revised values area.
 * @returns Rules remapped to their original summaries, with removed references cleared individually. */
export function remapWorkbookPivotFieldMeasures(entries: readonly WorkbookPivotFieldSettings[],
  before: WorkbookPivotTable, after: WorkbookPivotLayout): readonly WorkbookPivotFieldSettings[] {
  if (!entries.some(({ filter, sort }) => isWorkbookPivotMeasureFilter(filter) || typeof sort === "object")) return entries;
  const indexes = mapMeasureSlots(before, after);
  return entries.flatMap(({ filter, sort, ...ref }) => {
    const filterMeasure = isWorkbookPivotMeasureFilter(filter) ? indexes.get(filter.measure) : undefined;
    const sortMeasure = typeof sort === "object" ? indexes.get(sort.measure) : undefined;
    const nextFilter = isWorkbookPivotMeasureFilter(filter) ? filterMeasure === undefined ? undefined : { ...filter, measure: filterMeasure } : filter;
    const nextSort = typeof sort === "object" ? sortMeasure === undefined ? undefined : { ...sort, measure: sortMeasure } : sort;
    return nextFilter || nextSort ? [{ ...ref, filter: nextFilter, sort: nextSort }] : [];
  });
}

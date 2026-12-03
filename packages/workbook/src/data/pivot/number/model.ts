import { WorkbookError } from "../../../model/error";
import { maximumWorkbookPivotCells, workbookPivotKey } from "../cache";
import type { WorkbookPivotCache } from "../types";
import { workbookPivotNumberItemCount } from "./ranges";
import type { WorkbookPivotNumberGroup, WorkbookPivotNumberLabels, WorkbookPivotNumberSource } from "./types";

const numberSources = new WeakMap<WorkbookPivotCache, ReadonlyMap<number, WorkbookPivotNumberSource>>();

/** @param cache - Typed source snapshot. @returns Ordinary numeric fields with complete, finite data and their effective bounds. */
export function workbookPivotNumberSources(cache: WorkbookPivotCache): ReadonlyMap<number, WorkbookPivotNumberSource> {
  const saved = numberSources.get(cache);
  if (saved) return saved;
  const sources = new Map<number, WorkbookPivotNumberSource>();
  for (let field = 0; field < cache.fields.length; field++) {
    if (cache.dateFields?.includes(field)) continue;
    let minimum = Infinity, maximum = -Infinity, integer = true;
    for (const record of cache.records) {
      const value = record[field];
      if (typeof value !== "number" || !Number.isFinite(value)) { minimum = Infinity; break; }
      minimum = Math.min(minimum, value);
      maximum = Math.max(maximum, value);
      integer &&= Number.isSafeInteger(value);
    }
    if (Number.isFinite(minimum)) sources.set(field, Object.freeze({ minimum, maximum, integer }));
  }
  if (Object.isFrozen(cache)) numberSources.set(cache, sources);
  return sources;
}

/** @param groups - Incoming number ranges. @param axes - Source fields on either group axis.
 * @returns Detached group settings with valid source positions and imported ordinals. */
export function copyWorkbookPivotNumberGroups(groups: readonly WorkbookPivotNumberGroup[], axes: readonly number[]): readonly WorkbookPivotNumberGroup[] {
  if (groups.length > axes.length || new Set(groups.map(({ field }) => field)).size !== groups.length
    || groups.reduce((sum, { labels }) => sum + (labels?.items.length ?? 0), 0) > maximumWorkbookPivotCells) {
    throw new WorkbookError("invalid-input", "每个行列字段只能使用一个数值分组。");
  }
  return Object.freeze([...groups].sort((left, right) => left.field - right.field).map(({ field, interval, start, end, labels }) => {
    if (!axes.includes(field) || !Number.isFinite(interval) || interval <= 0
      || start !== undefined && !Number.isFinite(start) || end !== undefined && !Number.isFinite(end)
      || start !== undefined && end !== undefined && start >= end) {
      throw new WorkbookError("invalid-input", "请选择有效的数值字段、起止数值和大于零的步长。");
    }
    return Object.freeze({ field, interval, ...(start !== undefined && { start }), ...(end !== undefined && { end }),
      ...(labels && { labels: copyNumberLabels(labels, interval) }) });
  }));
}

/** @param labels - Native labels captured with an earlier refresh. @param interval - Applied native width.
 * @returns Validated source order and its display preference. */
function copyNumberLabels({ start, end, integer, items, order }: WorkbookPivotNumberLabels, interval: number): WorkbookPivotNumberLabels {
  if (typeof integer !== "boolean" || items.length !== workbookPivotNumberItemCount(start, end, interval)
    || items.some(item => typeof item !== "string" || !item.length) || new Set(items.map(workbookPivotKey)).size !== items.length
    || order && (new Set(order).size !== order.length || order.some(index => !Number.isInteger(index) || index < 0 || index >= items.length))) {
    throw new WorkbookError("invalid-input", "无效的数值分组成员或顺序。");
  }
  return Object.freeze({ start, end, integer, items: Object.freeze([...items]), ...(order?.length && { order: Object.freeze([...order]) }) });
}

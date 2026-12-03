import { formatWorkbookClockTime, formatWorkbookDate, workbookDateTimeSeconds } from "../../../model/date";
import { WorkbookError } from "../../../model/error";
import { allocateWorkbookPivotFieldName, expandWorkbookPivotFields } from "../axis";
import { maximumWorkbookPivotCells } from "../cache";
import { workbookPivotFieldNames } from "../calculated/names";
import type { WorkbookPivotCache, WorkbookPivotFieldItemOrder, WorkbookPivotLayout, WorkbookPivotValue } from "../types";
import { workbookPivotDateBound, workbookPivotDateGroupKind, workbookPivotDateItemCount, workbookPivotDateUnitLabels } from "./model";
import { pivotCalendarItems, pivotCalendarMember, pivotCalendarParts, pivotClockMember } from "./members";
import { workbookPivotTimeBound } from "./time";
import type { WorkbookPivotResolvedDateField } from "./types";

/** @param record - Original source row. @param field - Source column. @returns Its cached scalar. */
function sourceMember(record: readonly WorkbookPivotValue[], field: number): WorkbookPivotValue { return record[field]!; }

/** @param cache - Typed source records. @param layout - Validated source field placements. @param captions - Reserved measure names.
 * @returns Native axis indexes and a projection that leaves measure and filter values unmodified. */
export function projectWorkbookPivotDates(cache: WorkbookPivotCache, layout: WorkbookPivotLayout, captions: readonly string[]) {
  const fields = workbookPivotFieldNames(cache.fields, layout.calculatedFields);
  if (!layout.dateGroups?.length) return { fields, layout, dateFields: [], member: sourceMember };
  const dateSystem = cache.dateSystem ?? "1900";
  const names = [...fields];
  const used = new Set([...names, ...captions].map(name => name.toUpperCase()));
  const nested = new Map<number, readonly number[]>();
  const levels = new Map<number, WorkbookPivotResolvedDateField>();
  const dateItemOrder: WorkbookPivotFieldItemOrder[] = [];
  const days = new Map<number, ReturnType<typeof pivotCalendarParts>>();
  const clockBounds = new Map<number, readonly [number, number]>();
  let memberCount = 0;

  for (const group of layout.dateGroups) {
    const clock = workbookPivotDateGroupKind(cache, group) === "time";
    let first = Infinity, last = -Infinity;
    for (const record of cache.records) {
      const value = record[group.field] as number;
      const point = clock ? value : Math.floor(value);
      first = Math.min(first, point);
      last = Math.max(last, point);
    }
    const start = group.start === undefined ? first : clock ? workbookPivotTimeBound(group.start) : workbookPivotDateBound(group.start, dateSystem);
    const end = group.end === undefined ? last : clock ? workbookPivotTimeBound(group.end) : workbookPivotDateBound(group.end, dateSystem);
    const startTimestamp = group.start?.includes("T") ? group.start : undefined;
    const endTimestamp = group.end?.includes("T") ? group.end : undefined;
    const startDay = Math.floor(start), endDay = Math.floor(end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      throw new WorkbookError("invalid-input", "日期或时间分组需要有效的起止范围。");
    }
    // Resolve clock bounds once in seconds, including the normalized spelling of whole seconds from XLSX.
    const limits = clock ? [workbookDateTimeSeconds(start), workbookDateTimeSeconds(end)] as const : undefined;
    if (limits ? limits[0] > limits[1] : endTimestamp ? start > end : startDay > endDay) {
      throw new WorkbookError("invalid-input", "分组的起始日期或时间不能晚于结束。");
    }
    if (limits) clockBounds.set(group.field, limits);
    const startLabel = clock ? formatWorkbookClockTime(start) : formatWorkbookDate(startDay, dateSystem);
    const endLabel = clock ? formatWorkbookClockTime(end) : formatWorkbookDate(endDay, dateSystem);
    if (!clock) days.set(startDay, pivotCalendarParts(startLabel));
    const toExpand: number[] = [];
    // The finest level uses the source column's native field. Additional fields have no records in the source cache.
    for (const [index, unit] of [...group.units].reverse().entries()) {
      const stored = group.labels?.fields.find(level => level.unit === unit);
      const field = index === 0 ? group.field : names.length;
      const base = names[group.field]!;
      const name = index === 0 ? base : allocateWorkbookPivotFieldName(stored && stored.name.toUpperCase() !== base.toUpperCase()
        ? stored.name : `${workbookPivotDateUnitLabels[unit]}(${base})`, used);
      if (index !== 0) names.push(name);
      const daysPerGroup = unit === "days" ? group.daysPerGroup : undefined;
      const width = workbookPivotDateItemCount(unit, startLabel, endLabel, daysPerGroup, dateSystem);
      memberCount += width;
      if (memberCount > maximumWorkbookPivotCells) throw new WorkbookError("resource-limit", "日期分组的成员太多，请缩短日期范围或增加天数。");
      const level = { field, sourceField: group.field, unit, name, start, end, startTimestamp, endTimestamp, daysPerGroup,
        ...(clock && { clock: true as const }), autoStart: group.start === undefined, autoEnd: group.end === undefined };
      const { items, order } = pivotCalendarItems(level, width, group, dateSystem);
      levels.set(field, { ...level, items });
      dateItemOrder.push({ field, items: order ? orderGroupItems(items, order) : items });
      toExpand.unshift(field);
    }
    nested.set(group.field, toExpand);
  }

  const expanded = expandWorkbookPivotFields(layout, nested);
  const fieldItemOrder = [...(layout.fieldItemOrder ?? []).filter(({ field }) => !levels.has(field)), ...dateItemOrder];
  return { fields: names, layout: { ...expanded, fieldItemOrder }, dateFields: [...levels.values()],
    /** @param record - Original source row. @param field - Field in the expanded axis space. @returns One axis member. */
    member(record: readonly WorkbookPivotValue[], field: number): WorkbookPivotValue {
      const level = levels.get(field);
      if (!level) return record[field]!;
      const value = record[level.sourceField] as number;
      if (level.clock) {
        const seconds = workbookDateTimeSeconds(value);
        const [start, end] = clockBounds.get(level.sourceField)!;
        if (seconds < start) return level.items[0]!;
        if (seconds > end) return level.items.at(-1)!;
        return level.items[pivotClockMember(level.unit, seconds)]!;
      }
      const day = Math.floor(value);
      if (value < level.start) return level.items[0]!;
      if ((level.endTimestamp ? value : day) > level.end) return level.items.at(-1)!;
      let parts = days.get(day);
      if (!parts) {
        parts = pivotCalendarParts(formatWorkbookDate(day, dateSystem));
        days.set(day, parts);
      }
      return level.items[pivotCalendarMember(level, value, parts, days.get(Math.floor(level.start))![0])]!;
    }
  };
}

/** @param items - Canonical group membership. @param order - Producer's ordered member indices.
 * @returns Display order independent of the cache ordinals. */
function orderGroupItems(items: readonly (string | number)[], order: readonly number[]): readonly (string | number)[] {
  const placed = new Set(order);
  return [...order.map(index => items[index]!), ...items.filter((_, index) => !placed.has(index))];
}

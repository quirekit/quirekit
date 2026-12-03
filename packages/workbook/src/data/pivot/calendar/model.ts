import { workbookDateSerial } from "../../../model/date";
import { WorkbookError } from "../../../model/error";
import { copyWorkbookPivotValue, maximumWorkbookPivotCells, workbookPivotKey } from "../cache";
import type { WorkbookPivotCache } from "../types";
import { workbookPivotTimeBound, workbookPivotTimeBoundPattern, workbookPivotTimeUnits } from "./time";
import type { WorkbookPivotDateGroup, WorkbookPivotDateUnit, WorkbookPivotSavedDateLabels } from "./types";

/** Native calendar levels supported by the planner and codec. */
export const workbookPivotDateUnits = ["years", "quarters", "months", "days", "hours", "minutes", "seconds"] as const satisfies readonly WorkbookPivotDateUnit[];

/** Text displayed by the field editor and generated grouping captions. */
export const workbookPivotDateUnitLabels: Readonly<Record<WorkbookPivotDateUnit, string>> = Object.freeze({
  years: "年", quarters: "季度", months: "月", days: "日", hours: "小时", minutes: "分", seconds: "秒"
});

/** Largest supported standalone day interval. */
export const maximumWorkbookPivotDayInterval = 32_767;

/** Calendar dates or local timestamps, independent of the machine's timezone. */
export const workbookPivotDateBoundPattern = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}(?:\.\d{1,20})?))?$/u;

/** @param value - Date or local timestamp. @param dateSystem - Workbook calendar. @returns A native serial or NaN. */
export function workbookPivotDateBound(value: string, dateSystem: "1900" | "1904"): number {
  const match = workbookPivotDateBoundPattern.exec(value);
  if (!match) return NaN;
  const [, year, month, day, hours = "0", minutes = "0", seconds = "0"] = match;
  const serial = workbookDateSerial(Number(year), Number(month), Number(day), dateSystem);
  const hour = Number(hours), minute = Number(minutes), second = Number(seconds);
  if (!(serial >= (dateSystem === "1900" ? 1 : 0)) || hour >= 24 || minute >= 60 || second >= 60) return NaN;
  return serial + (hour * 3600 + minute * 60 + second) / 86_400;
}

/** @param cache - Last refreshed source and its effective typing. @param group - Canonical grouping settings.
 * @returns Whether to use clock bounds or calendar bounds for this field. */
export function workbookPivotDateGroupKind(cache: WorkbookPivotCache, group: WorkbookPivotDateGroup): "time" | "date" {
  const bounds = [group.start, group.end].filter(bound => bound !== undefined);
  if (cache.timeFields?.includes(group.field)) {
    if (group.units.every(unit => workbookPivotTimeUnits.some(time => time === unit))
      && bounds.every(bound => workbookPivotTimeBoundPattern.test(bound))) return "time";
    throw new WorkbookError("invalid-input", "时间字段可按小时、分钟或秒分组，起止时间使用 HH:mm:ss。");
  }
  if (cache.dateFields?.includes(group.field) && bounds.every(bound => workbookPivotDateBoundPattern.test(bound))) return "date";
  throw new WorkbookError("invalid-input", `「${cache.fields[group.field]}」需要完整的日期或时间字段及对应的起止范围。`);
}

const periodicMemberCounts = { quarters: 4, months: 12, days: 366, hours: 24, minutes: 60, seconds: 60 } as const;

/** @param unit - Calendar level. @param start - First ISO day. @param end - Last ISO day.
 * @param daysPerGroup - Optional fixed interval for a standalone day group. @param dateSystem - Epoch for interval arithmetic.
 * @returns Count of native group members, including the two out-of-range buckets. */
export function workbookPivotDateItemCount(unit: WorkbookPivotDateUnit, start: string, end: string,
  daysPerGroup = 1, dateSystem: "1900" | "1904" = "1900"): number {
  if (unit === "years") return Number(end.slice(0, 4)) - Number(start.slice(0, 4)) + 3;
  if (unit === "days" && daysPerGroup > 1) {
    const days = Math.floor(workbookPivotDateBound(end, dateSystem)) - Math.floor(workbookPivotDateBound(start, dateSystem));
    return Math.floor(days / daysPerGroup) + 3;
  }
  return periodicMemberCounts[unit] + 2;
}

/** @param settings - Authored grouping. @param axes - Groupable source columns. @returns Validated options in calendar order. */
export function copyWorkbookPivotDateGroups(settings: readonly WorkbookPivotDateGroup[], axes: readonly number[]): readonly WorkbookPivotDateGroup[] {
  if (settings.length > axes.length || new Set(settings.map(group => group.field)).size !== settings.length) {
    throw new WorkbookError("invalid-input", "每个行列字段只能使用一套日期分组。");
  }
  return Object.freeze([...settings].sort((left, right) => left.field - right.field).map(({ field, units, start, end, daysPerGroup, labels }) => {
    const ordered = workbookPivotDateUnits.filter(unit => units.includes(unit));
    const clock = [start, end].some(bound => workbookPivotTimeBoundPattern.test(bound ?? ""));
    const startSerial = start === undefined ? -Infinity : clock ? workbookPivotTimeBound(start) : workbookPivotDateBound(start, "1900");
    const endSerial = end === undefined ? Infinity : clock ? workbookPivotTimeBound(end) : workbookPivotDateBound(end, "1900");
    const startsAfterEnd = clock || end?.includes("T") ? startSerial > endSerial : Math.floor(startSerial) > endSerial;
    if (!axes.includes(field) || !ordered.length || ordered.length !== units.length
      || Number.isNaN(startSerial) || Number.isNaN(endSerial) || startsAfterEnd) {
      throw new WorkbookError("invalid-input", "请选择有效的日期或时间字段、分组粒度和起止范围。");
    }
    if (daysPerGroup !== undefined && (!Number.isInteger(daysPerGroup) || daysPerGroup < 1 || daysPerGroup > maximumWorkbookPivotDayInterval
      || ordered.length !== 1 || ordered[0] !== "days")) {
      throw new WorkbookError("invalid-input", "固定天数仅可用于单独按日分组。");
    }
    return Object.freeze({ field, units: Object.freeze(ordered), ...(start && { start }), ...(end && { end }),
      ...(daysPerGroup && daysPerGroup > 1 && { daysPerGroup }),
      ...(labels && { labels: copyWorkbookPivotDateLabels(labels, ordered, daysPerGroup) }) });
  }));
}

/** @param labels - Imported captions and members. @param units - Authored levels.
 * @param daysPerGroup - Optional native day interval. @returns Validated display labels detached from the input package. */
function copyWorkbookPivotDateLabels(labels: WorkbookPivotSavedDateLabels, units: readonly WorkbookPivotDateUnit[],
  daysPerGroup?: number): WorkbookPivotSavedDateLabels {
  const { start, end, fields } = labels;
  const clock = workbookPivotTimeBoundPattern.test(start);
  const first = clock ? workbookPivotTimeBound(start) : workbookPivotDateBound(start, "1900");
  const last = clock ? workbookPivotTimeBound(end) : workbookPivotDateBound(end, "1900");
  if (!Number.isFinite(first) || !Number.isFinite(last) || first > last
    || clock && units.some(unit => !workbookPivotTimeUnits.some(time => time === unit))
    || fields.length > units.length || new Set(fields.map(field => field.unit)).size !== fields.length) {
    throw new WorkbookError("invalid-input", "无效的数据透视表日期分组标签。");
  }
  return Object.freeze({ start, end, fields: Object.freeze(fields.map(({ unit, name, items, order }) => {
    if (!units.includes(unit) || !name.trim() || name.length > 255 || /[\u0000-\u001f]/u.test(name)
      || items.length > maximumWorkbookPivotCells || items.length !== workbookPivotDateItemCount(unit, start, end, daysPerGroup)
      || items.some(item => typeof item !== "number" && (typeof item !== "string" || !item.length))
      || new Set(items.map(workbookPivotKey)).size !== items.length
      || order && (order.length !== new Set(order).size || order.some(index => !Number.isInteger(index) || index < 0 || index >= items.length))) {
      throw new WorkbookError("invalid-input", "无效的数据透视表日期分组标签。");
    }
    items.forEach(copyWorkbookPivotValue);
    return Object.freeze({ unit, name, items: Object.freeze([...items]), ...(order?.length && { order: Object.freeze([...order]) }) });
  })) });
}

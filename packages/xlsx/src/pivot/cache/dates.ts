import type { Element } from "@xmldom/xmldom";
import { formatWorkbookClockTime, formatWorkbookDate, maximumWorkbookPivotCells, maximumWorkbookPivotDayInterval, workbookDateTimeSeconds,
  workbookPivotDateItemCount, workbookPivotDateUnits, workbookPivotKey, workbookPivotTimeUnits,
  type WorkbookPivotCache, type WorkbookPivotResolvedDateField, type WorkbookSession } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex } from "../../opc/xml";
import { readXlsxDateSerial, writeXlsxDateSerial } from "../../value/date";
import type { XlsxPivotDateField } from "../types";
import { pivotChild } from "../xml";
import { readPivotRangeAutomatic } from "./groups";
import { readXlsxPivotTime, writeXlsxPivotTime } from "./time";
import { readPivotValue, writePivotValue } from "./values";

/** @param field - Original cache field. @param index - Native index.
 * @param cache - Typed source rows. @param name - Decoded field name. @param dateSystem - Workbook epoch.
 * @returns The native date or clock grouping, if one exists. */
export function readXlsxPivotDateField(field: Element, index: number, cache: WorkbookPivotCache, name: string,
  dateSystem: WorkbookSession["dateSystem"]): XlsxPivotDateField | undefined {
  const group = child(field, "fieldGroup");
  if (!group) return undefined;
  const sourceField = readIndex(group, "base");
  const parent = readIndex(group, "par");
  const range = child(group, "rangePr"), values = child(group, "groupItems");
  const unit = workbookPivotDateUnits.find(value => value === range?.getAttribute("groupBy"));
  const clock = sourceField !== undefined && cache.timeFields?.includes(sourceField) === true;
  const interval = range?.hasAttribute("groupInterval") ? Number(range.getAttribute("groupInterval")) : 1;
  if (sourceField === undefined || !clock && !cache.dateFields?.includes(sourceField) || !unit || !range || !values
    || clock && !workbookPivotTimeUnits.some(time => time === unit)
    || index < cache.fields.length && sourceField !== index || group.hasAttribute("par") && parent === undefined
    || !hasKnownChildren(group, ["rangePr", "groupItems"]) || !hasKnownAttributes(group, ["base", "par"])
    || !hasKnownChildren(range, []) || !hasKnownAttributes(range, ["groupBy", "startDate", "endDate", "autoStart", "autoEnd", "groupInterval"])
    || !Number.isInteger(interval) || interval < 1 || interval > maximumWorkbookPivotDayInterval
    || interval > 1 && unit !== "days" || !hasKnownAttributes(values, ["count"])) {
    throw new Error("数据透视表使用了未映射的日期分组。");
  }
  const autoStart = readPivotRangeAutomatic(range, "autoStart"), autoEnd = readPivotRangeAutomatic(range, "autoEnd");
  let first = Infinity, last = -Infinity;
  for (const record of cache.records) {
    const value = record[sourceField] as number;
    const point = clock ? value : Math.floor(value);
    first = Math.min(first, point);
    last = Math.max(last, point);
  }
  const read = clock ? readClockBound : readBound;
  const lower = read(range, "startDate", autoStart, first, dateSystem);
  const upper = read(range, "endDate", autoEnd, last, dateSystem);
  const startDay = Math.floor(lower.serial), endDay = Math.floor(upper.serial);
  // Earlier workbook exports used midnight to represent an entire end date for coarse periods.
  const legacyMidnight = ["years", "quarters", "months"].includes(unit) && upper.text?.endsWith("T00:00:00");
  const wholeEndDay = clock || autoEnd || legacyMidnight || upper.text === nativeWholeDayEnd(endDay, dateSystem);
  const startTimestamp = !clock && !autoStart && lower.serial !== startDay ? lower.text : undefined;
  const endTimestamp = !wholeEndDay && upper.text?.includes("T") ? upper.text.replace(/(T00:00:00)\.0+$/u, "$1") : undefined;
  const start = lower.serial, end = clock || endTimestamp ? upper.serial : endDay;
  const members = children(values);
  const firstLabel = clock ? formatWorkbookClockTime(start) : formatWorkbookDate(startDay, dateSystem);
  const lastLabel = clock ? formatWorkbookClockTime(end) : formatWorkbookDate(endDay, dateSystem);
  const count = workbookPivotDateItemCount(unit, firstLabel, lastLabel, interval, dateSystem);
  const reversed = clock ? workbookDateTimeSeconds(start) > workbookDateTimeSeconds(end) : endTimestamp ? start > end : startDay > endDay;
  if (reversed || count > maximumWorkbookPivotCells || members.length !== count
    || values.hasAttribute("count") && readIndex(values, "count") !== members.length) {
    throw new Error("数据透视表的日期分组成员与边界不一致。");
  }
  const items = members.map(member => {
    const value = readPivotValue(member);
    if (typeof value !== "string" && typeof value !== "number") throw new Error("数据透视表使用了未映射的日期组标签。");
    return value;
  });
  if (new Set(items.map(workbookPivotKey)).size !== items.length) throw new Error("数据透视表的日期组标签不唯一。");
  return { field: index, sourceField, unit, name, parent, start, end, autoStart, autoEnd, items,
    startTimestamp, endTimestamp, ...(clock && { clock: true }), ...(interval > 1 && { daysPerGroup: interval }) };
}

/** @param range - Native grouping range. @param key - Lower or upper date attribute.
 * @param automatic - Whether the original producer follows its source. @param inferred - Bound from the original cache.
 * @param system - Epoch declared by the workbook. @returns The native boundary and exact local spelling, when present. */
function readBound(range: Element, key: "startDate" | "endDate", automatic: boolean, inferred: number, system: "1900" | "1904") {
  if (!range.hasAttribute(key) && automatic) return { serial: inferred, text: undefined };
  const text = (range.getAttribute(key) ?? "").replace(/Z$/u, "");
  const serial = readXlsxDateSerial(text, system);
  if (serial === undefined || serial < (system === "1900" ? 1 : 0) || automatic && Math.floor(serial) !== inferred) {
    throw new Error("数据透视表使用了未映射的日期分组边界。");
  }
  return { serial: automatic ? inferred : serial, text };
}

/** @param range - Native grouping range. @param key - Lower or upper date attribute.
 * @param automatic - Whether this end follows the source. @param inferred - Bound from the cached records.
 * @param system - Epoch declared by the workbook. @returns The exact clock serial to use for this end. */
function readClockBound(range: Element, key: "startDate" | "endDate", automatic: boolean, inferred: number, system: WorkbookSession["dateSystem"]) {
  if (!range.hasAttribute(key) && automatic) return { serial: inferred, text: undefined };
  const serial = readXlsxPivotTime(range.getAttribute(key) ?? "", system);
  // WPS may store a 1904 automatic range with midnight in the XML, even when the result contains later times.
  const placeholder = system === "1904" && serial === 0;
  if (serial === undefined || automatic && !placeholder && workbookDateTimeSeconds(serial) !== workbookDateTimeSeconds(inferred)) {
    throw new Error("数据透视表使用了未映射的时间分组边界。");
  }
  return { serial: automatic ? inferred : serial, text: undefined };
}

/** @param field - Native cache field. @param level - Planned range and member indexes. @param system - Workbook epoch.
 * @returns The indexes that this pivot definition will use for the field. */
export function writeXlsxPivotDateField(field: Element, level: WorkbookPivotResolvedDateField,
  system: "1900" | "1904"): ReadonlyMap<string, number> {
  const group = pivotChild(field, "fieldGroup", { base: level.sourceField });
  // Keep an explicitly selected midnight distinguishable from the legacy whole-day encoding.
  const timestamp = level.endTimestamp?.endsWith("T00:00:00") ? level.endTimestamp + ".0" : level.endTimestamp;
  pivotChild(group, "rangePr", { groupBy: level.unit, autoStart: level.autoStart ? undefined : false,
    autoEnd: level.autoEnd ? undefined : false,
    startDate: level.clock ? writeXlsxPivotTime(level.start, system) : level.startTimestamp ?? writeXlsxDateSerial(level.start, system),
    endDate: level.clock ? writeXlsxPivotTime(level.end, system)
      : timestamp ?? (level.autoEnd ? writeXlsxDateSerial(level.end, system) : nativeWholeDayEnd(level.end, system)),
    groupInterval: level.daysPerGroup ?? 1 });
  const items = pivotChild(group, "groupItems", { count: level.items.length });
  level.items.forEach(value => writePivotValue(items, value));
  return new Map(level.items.map((value, index) => [workbookPivotKey(value), index]));
}

/** @param day - Inclusive final day in the workbook epoch. @param system - Workbook calendar.
 * @returns The final representable instant before midnight for a native inclusive end bound. */
function nativeWholeDayEnd(day: number, system: "1900" | "1904"): string {
  const nextDay = day + 1;
  const spacing = 2 ** (Math.ceil(Math.log2(nextDay)) - 53);
  return writeXlsxDateSerial(nextDay - spacing, system);
}

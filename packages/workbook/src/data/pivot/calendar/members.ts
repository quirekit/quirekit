import { formatWorkbookClockTime, formatWorkbookDate, workbookDateSerial, workbookDateTimeSeconds } from "../../../model/date";
import { workbookPivotKey } from "../cache";
import type { WorkbookPivotDateGroup, WorkbookPivotDateUnit, WorkbookPivotResolvedDateField } from "./types";

const leapTemplate = workbookDateSerial(2000, 1, 1, "1900");
const leapMonthOffsets = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];
const quarterNames = ["一", "二", "三", "四"];

/** @param date - Canonical local calendar day. @returns Year, month, and day with one-based values. */
export function pivotCalendarParts(date: string): readonly [number, number, number] {
  return [Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10))];
}

/** @param level - Native field including its first day and assigned period.
 * @param value - Original source serial. @param parts - Calendar parts of its floored day. @param firstYear - Start year.
 * @returns A one-based index into the in-range members. */
export function pivotCalendarMember(level: WorkbookPivotResolvedDateField, value: number,
  [year, month, day]: readonly [number, number, number], firstYear: number): number {
  switch (level.unit) {
    case "years": return year - firstYear + 1;
    case "quarters": return Math.ceil(month / 3);
    case "months": return month;
    case "days": return level.daysPerGroup
      ? Math.floor((Math.floor(value) - Math.floor(level.start)) / level.daysPerGroup) + 1
      : leapMonthOffsets[month - 1]! + day;
    default: return pivotClockMember(level.unit, workbookDateTimeSeconds(value));
  }
}

/** @param unit - Clock period. @param seconds - Seconds since midnight.
 * @returns One-based ordinal of the hour, minute, or second within its period. */
export function pivotClockMember(unit: WorkbookPivotDateUnit, seconds: number): number {
  if (unit === "hours") return Math.floor(seconds / 3600) + 1;
  if (unit === "minutes") return Math.floor(seconds / 60) % 60 + 1;
  return Math.floor(seconds) % 60 + 1;
}

/** @param unit - Native grouping period. @param index - One-based ordinal inside the regular member list.
 * @param start - First included serial. @param end - Last included serial. @param step - Days per fixed range.
 * @param dateSystem - Cache epoch. @param firstYear - Year of the lower bound.
 * @returns A generated label that can stand alone in a native workbook. */
function memberLabel(unit: WorkbookPivotDateUnit, index: number, start: number, end: number, step: number | undefined,
  dateSystem: "1900" | "1904", firstYear: number): string {
  switch (unit) {
    case "years": return `${firstYear + index - 1}年`;
    case "quarters": return `第${quarterNames[index - 1]}季`;
    case "months": return `${index}月`;
    case "days": {
      if (step) {
        const first = Math.floor(start) + (index - 1) * step;
        return formatWorkbookDate(first, dateSystem) + " – " + formatWorkbookDate(Math.min(Math.floor(end), first + step - 1), dateSystem);
      }
      const [, month, day] = pivotCalendarParts(formatWorkbookDate(leapTemplate + index - 1, "1900"));
      return `${month}月${day}日`;
    }
    default: return String(index - 1).padStart(2, "0");
  }
}

/** @param level - Planned calendar metadata. @param width - Count including the two out-of-range buckets.
 * @param group - Original labels tied to its former bounds. @param dateSystem - Source workbook calendar.
 * @returns The member labels and display preference in native ordinal space. */
export function pivotCalendarItems(level: Omit<WorkbookPivotResolvedDateField, "items">, width: number,
  group: WorkbookPivotDateGroup, dateSystem: "1900" | "1904") {
  const { unit, start, end, daysPerGroup } = level;
  const first = level.clock ? formatWorkbookClockTime(start) : formatWorkbookDate(Math.floor(start), dateSystem);
  const last = level.clock ? formatWorkbookClockTime(end) : formatWorkbookDate(Math.floor(end), dateSystem);
  const saved = group.labels;
  const stored = saved?.fields.find(field => field.unit === unit);
  const firstYear = Number(first.slice(0, 4)), lastYear = Number(last.slice(0, 4));
  const priorYear = Number(saved?.start.slice(0, 4)), priorEnd = Number(saved?.end.slice(0, 4));
  const sameDays = saved?.start === first && saved.end === last;
  const order = daysPerGroup && !sameDays || unit === "years" && (firstYear !== priorYear || lastYear !== priorEnd)
    ? undefined : stored?.order;
  const items: (string | number)[] = [stored && saved?.start === first ? stored.items[0]! : `<${level.startTimestamp ?? first}`];
  for (let index = 1; index < width - 1; index++) {
    const priorIndex = unit === "years" ? firstYear + index - priorYear : index;
    const old = stored && (!daysPerGroup || sameDays) && priorIndex > 0 && priorIndex < stored.items.length - 1
      ? stored.items[priorIndex] : undefined;
    items.push(old ?? memberLabel(unit, index, start, end, daysPerGroup, dateSystem, firstYear));
  }
  items.push(stored && saved?.end === last ? stored.items.at(-1)! : `>${level.endTimestamp ?? last}`);
  // Localized captions from the producer may collide with periods introduced by a refresh.
  if (stored && new Set(items.map(workbookPivotKey)).size !== items.length) {
    return pivotCalendarItems(level, width, { ...group, labels: undefined }, dateSystem);
  }
  return { items, order };
}

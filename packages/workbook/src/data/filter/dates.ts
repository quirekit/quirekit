import { formatWorkbookDate, workbookDateSerial } from "../../model/date";
import type { WorkbookCellResult } from "../../model/types";
import { maskWorkbookNumberFormat } from "../../presentation/number-format/mask";

const lastCalendarDay = {
  "1900": workbookDateSerial(9999, 12, 31, "1900"),
  "1904": workbookDateSerial(9999, 12, 31, "1904")
};

/** @param group - Native grouping key expressed as YYYY, YYYY-MM or YYYY-MM-DD.
 * @returns Whether the calendar prefix can be persisted as a date group. */
export function isWorkbookFilterDateGroup(group: string): boolean {
  if (!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/u.test(group) || Number(group.slice(0, 4)) < 1900) return false;
  const [year, month = 1, day = 1] = group.split("-").map(Number);
  return Number.isFinite(workbookDateSerial(year!, month, day, "1900"));
}

/** @param result - Cell value or cached formula result. @param numberFormat - Effective Excel format.
 * @param dateSystem - Workbook serial epoch. @returns The day serial when the cell represents a date. */
export function workbookFilterDateSerial(result: WorkbookCellResult, numberFormat: string | undefined, dateSystem: "1900" | "1904"): number | null {
  if (result.status !== "value" || typeof result.value !== "number" || !numberFormat) return null;
  const value = result.value;
  const serial = Math.floor(value);
  if (!Number.isFinite(serial) || serial < (dateSystem === "1904" ? 0 : 1) || serial > lastCalendarDay[dateSystem]) return null;
  const sections = maskWorkbookNumberFormat(numberFormat).split(";");
  const section = (value === 0 && sections.length > 2 ? sections[2] : sections[0])!.toLowerCase();
  if (!/[yd]/u.test(section) && (!section.includes("m") || /[hs]/u.test(section))
    && !/\[\$-f800\]/iu.test(numberFormat)) return null;
  return serial;
}

/** @param result - Cell value or cached formula result. @param numberFormat - Effective Excel format.
 * @param dateSystem - Workbook serial epoch. @returns The calendar day, when the cell represents a date. */
export function workbookFilterDay(result: WorkbookCellResult, numberFormat: string | undefined, dateSystem: "1900" | "1904"): string | null {
  const serial = workbookFilterDateSerial(result, numberFormat, dateSystem);
  return serial === null ? null : formatWorkbookDate(serial, dateSystem);
}

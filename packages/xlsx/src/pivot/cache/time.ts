import { formatWorkbookClockTime, workbookPivotTimeBound, type WorkbookSession } from "@quirekit/workbook";

/** Built-in h:mm:ss keeps a clock column identifiable when its source formatting changes before refresh. */
export const pivotClockNumberFormatId = 21;

const clockDates = { "1900": "1899-12-30", "1904": "1904-01-01" } as const;

/** @param value - Native pivot time text. @param system - Workbook date system.
 * @returns Clock fraction for the cache's zero-day marker, or undefined for an ordinary date. */
export function readXlsxPivotTime(value: string, system: WorkbookSession["dateSystem"]): number | undefined {
  const day = value.slice(0, 10);
  if (value[10] !== "T" || (day !== clockDates[system] && !(system === "1900" && day === "1899-12-31"))) return undefined;
  const time = workbookPivotTimeBound(value.slice(11).replace(/Z$/u, ""));
  return Number.isFinite(time) ? time : undefined;
}

/** @param value - Clock fraction. @param system - Workbook date system. @returns SpreadsheetML date-time with the native zero-day marker. */
export function writeXlsxPivotTime(value: number, system: WorkbookSession["dateSystem"]): string {
  return clockDates[system] + "T" + formatWorkbookClockTime(value);
}

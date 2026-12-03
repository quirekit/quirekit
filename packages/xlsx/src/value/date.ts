import { formatWorkbookClockTime, formatWorkbookDate, workbookDateSerial, type WorkbookSession } from "@quirekit/workbook";

const secondsPerDay = 86_400;

/** @param value - Native ISO date or date-time text. @param system - File-wide serial date system.
 * @returns A serial interpreted using the file's calendar fields, or undefined for unsupported spellings. */
export function readXlsxDateSerial(value: string, system: WorkbookSession["dateSystem"]): number | undefined {
  const date = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?)?$/u.exec(value);
  if (!date) return undefined;
  const [, year, month, day, hours = "0", minutes = "0", seconds = "0"] = date;
  const days = workbookDateSerial(Number(year), Number(month), Number(day), system);
  const hour = Number(hours), minute = Number(minutes), second = Number(seconds);
  if (!Number.isFinite(days) || hour >= 24 || minute >= 60 || second >= 60) return undefined;
  return days + (hour * 3600 + minute * 60 + second) / secondsPerDay;
}

/** @param serial - Valid workbook date-time value. @param system - File-wide serial date system.
 * @returns Local calendar fields without a timezone conversion. */
export function writeXlsxDateSerial(serial: number, system: WorkbookSession["dateSystem"]): string {
  return formatWorkbookDate(Math.floor(serial), system) + "T" + formatWorkbookClockTime(serial);
}

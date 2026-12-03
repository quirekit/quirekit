import { maskWorkbookNumberFormat } from "../../../presentation/number-format/mask";

const secondsPerDay = 86_400;

/** Supported grouping levels for a field containing times within one day. */
export const workbookPivotTimeUnits = ["hours", "minutes", "seconds"] as const;

/** Local clock bounds, optionally including fractional seconds. */
export const workbookPivotTimeBoundPattern = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,20})?$/u;

/** @param value - Cached cell value. @returns Whether it represents a numeric fraction of one day. */
export function isWorkbookClockSerial(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value < 1;
}

/** @param format - Effective Excel number format. @param value - Nonnegative candidate serial.
 * @returns Whether this value displays a time of day. */
export function isWorkbookClockFormat(format: string | undefined, value: number): boolean {
  if (!format || /\[\$-f800\]/iu.test(format)) return false;
  const sections = maskWorkbookNumberFormat(format, "@").toLowerCase().split(";");
  const section = sections[value === 0 && sections.length > 2 ? 2 : 0]!;
  return !/[yd@]/u.test(section) && /[hs]/u.test(section);
}

/** @param text - Local clock bound. @returns The fraction of a day, or NaN for an invalid time. */
export function workbookPivotTimeBound(text: string): number {
  if (!workbookPivotTimeBoundPattern.test(text)) return NaN;
  const [hours, minutes, seconds] = text.split(":").map(Number) as [number, number, number];
  const value = (hours * 3600 + minutes * 60 + seconds) / secondsPerDay;
  return seconds < 60 && isWorkbookClockSerial(value) ? value : NaN;
}

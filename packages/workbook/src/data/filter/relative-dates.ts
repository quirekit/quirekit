import { workbookDateSerial } from "../../model/date";
import { WorkbookError } from "../../model/error";
import { workbookRelativeDatePresets, type WorkbookDateFilterWindow, type WorkbookRelativeDatePreset } from "../types";

type PeriodUnit = "day" | "week" | "month" | "quarter" | "year";

const definitions: Readonly<Record<WorkbookRelativeDatePreset, readonly [PeriodUnit, number]>> = {
  yesterday: ["day", -1], today: ["day", 0], tomorrow: ["day", 1],
  lastWeek: ["week", -1], thisWeek: ["week", 0], nextWeek: ["week", 1],
  lastMonth: ["month", -1], thisMonth: ["month", 0], nextMonth: ["month", 1],
  lastQuarter: ["quarter", -1], thisQuarter: ["quarter", 0], nextQuarter: ["quarter", 1],
  lastYear: ["year", -1], thisYear: ["year", 0], nextYear: ["year", 1]
};
const presets = new Set<string>(workbookRelativeDatePresets);
const endOfCalendar = {
  "1900": workbookDateSerial(9999, 12, 31, "1900") + 1,
  "1904": workbookDateSerial(9999, 12, 31, "1904") + 1
};

/** @param preset - Command or file value. @returns Whether this calendar period is supported. */
export function isWorkbookRelativeDatePreset(preset: unknown): preset is WorkbookRelativeDatePreset {
  return typeof preset === "string" && presets.has(preset);
}

/** @param window - Saved period. @param system - Calendar epoch, defaulting to the broader range.
 * @returns Whether the inclusive and exclusive bounds are valid day serials. */
export function isWorkbookDateFilterWindow(window: WorkbookDateFilterWindow | null | undefined,
  system: "1900" | "1904" = "1900"): window is WorkbookDateFilterWindow {
  return !!window && Number.isInteger(window.start) && Number.isInteger(window.end)
    && window.start >= 0 && window.start < window.end && window.end <= endOfCalendar[system];
}

/** @param date - UTC instant representing local calendar midnight. @param system - Workbook epoch.
 * @returns Calendar boundary truncated to the workbook's supported date span. */
function serialBoundary(date: Date, system: "1900" | "1904"): number {
  const year = date.getUTCFullYear();
  if (year > 9999) return endOfCalendar[system];
  if (year < (system === "1904" ? 1904 : 1900)) return 0;
  return workbookDateSerial(year, date.getUTCMonth() + 1, date.getUTCDate(), system);
}

/** @param preset - Requested relative period. @param reference - Host instant captured for this edit.
 * @param system - Workbook epoch. @returns Inclusive-exclusive bounds in Excel serials. */
export function workbookRelativeDateWindow(preset: WorkbookRelativeDatePreset, reference: Date, system: "1900" | "1904"): WorkbookDateFilterWindow {
  const year = reference.getFullYear(), month = reference.getMonth(), day = reference.getDate();
  const [unit, offset] = definitions[preset];
  let start: Date, end: Date;
  // Resolve the host's calendar date before doing arithmetic on UTC calendar fields, where DST cannot change a day's length.
  if (unit === "day" || unit === "week") {
    const step = unit === "day" ? 1 : 7;
    const weekday = unit === "week" ? new Date(Date.UTC(year, month, day)).getUTCDay() : 0;
    const first = day - weekday + step * offset;
    start = new Date(Date.UTC(year, month, first));
    end = new Date(Date.UTC(year, month, first + step));
  } else {
    const step = unit === "month" ? 1 : unit === "quarter" ? 3 : 12;
    const first = Math.floor(month / step) * step + step * offset;
    start = new Date(Date.UTC(year, first, 1));
    end = new Date(Date.UTC(year, first + step, 1));
  }
  const window = { start: serialBoundary(start, system), end: serialBoundary(end, system) };
  if (!isWorkbookDateFilterWindow(window)) throw new WorkbookError("invalid-input", "The date preset falls outside the workbook calendar.");
  return window;
}

import { formatWorkbookDate, workbookDateSerial } from "../../../model/date";
import { WorkbookError } from "../../../model/error";
import type { WorkbookForecastCadence } from "./types";

const lastDay = {
  "1900": workbookDateSerial(9999, 12, 31, "1900"),
  "1904": workbookDateSerial(9999, 12, 31, "1904")
};

/** @param time - Excel date serial. @param dateSystem - Source workbook calendar.
 * @returns Whether it represents a whole day inside the Excel date range. */
export function isWorkbookForecastDate(time: number, dateSystem: "1900" | "1904"): boolean {
  return Number.isInteger(time) && time >= (dateSystem === "1900" ? 1 : 0) && time <= lastDay[dateSystem];
}

/** @param time - Excel date serial. @param months - Number of calendar months to add.
 * @param dateSystem - Source workbook calendar. @param monthEnd - Whether to use the last day of the destination month.
 * @returns Date serial using the same calendar rule as the authored formula. */
function advanceMonth(time: number, months: number, dateSystem: "1900" | "1904", monthEnd: boolean): number {
  const basis = dateSystem === "1900" && time === 60 ? 59 : time;
  const [year, month, day] = formatWorkbookDate(basis, dateSystem).split("-").map(Number) as [number, number, number];
  const offset = year * 12 + month - 1 + months;
  const nextYear = Math.floor(offset / 12), nextMonth = offset % 12 + 1;
  const maximum = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  return workbookDateSerial(nextYear, nextMonth, monthEnd ? maximum : Math.min(day, maximum), dateSystem);
}

/** @param last - Final historical period. @param previous - Next-to-last historical period.
 * @param lastRow - One-based worksheet row of the final historical period. @param cadence - Interval units.
 * @param supplied - User's explicit interval. @param dateSystem - Workbook calendar.
 * @param monthEnd - Whether monthly periods follow month-end dates.
 * @returns The chosen interval and coordinated preview and formula generator. */
export function workbookForecastTimeline(last: number, previous: number, lastRow: number, cadence: WorkbookForecastCadence,
  supplied: number | undefined, dateSystem: "1900" | "1904", monthEnd = false) {
  const step = supplied ?? (cadence === "months" ? 1 : last - previous);
  if (!Number.isFinite(step) || step <= 0 || (cadence !== "periods" && !Number.isSafeInteger(step))) {
    throw new WorkbookError("invalid-input", "Choose a positive interval. A date interval must be a whole number.");
  }
  const end = `$A$${lastRow}`;
  const observed = `(${end}-$A$${lastRow - 1})`;
  // Advance actual calendar months consistently when a 1900 workbook contains Excel's fictitious leap day.
  const monthBasis = dateSystem === "1900" ? `IF(${end}=60,59,${end})` : end;
  /** @param period - Future period from one. @returns Timeline value and the formula used on the result sheet. */
  function project(period: number) {
    const increment = step * period;
    const time = cadence === "months" ? advanceMonth(last, increment, dateSystem, monthEnd) : last + increment;
    if (!Number.isFinite(time) || time <= last || (cadence !== "periods" && !isWorkbookForecastDate(time, dateSystem))) {
      throw new WorkbookError("invalid-input", "The requested future period is outside the timeline. Reduce the interval or horizon.");
    }
    const shifted = `${monthEnd ? "EOMONTH" : "EDATE"}(${monthBasis},${increment})`;
    const formula = cadence === "months" ? (dateSystem === "1900" ? `=IF(${shifted}=60,59,${shifted})` : `=${shifted}`)
      : `=${end}+${supplied === undefined ? observed + "*" + period : increment}`;
    return { time, formula };
  }
  return { step, project };
}

/** @param history - Increasing numeric periods or complete Excel calendar dates.
 * @param cadence - Interval units. @param supplied - User's explicit interval. @param dateSystem - Workbook calendar.
 * @returns A checked timeline anchored at the first observation and a forecast in its units. */
export function workbookSeasonalTimeline(history: readonly (readonly [number, number])[], cadence: WorkbookForecastCadence,
  supplied: number | undefined, dateSystem: "1900" | "1904") {
  const first = history[0]![0];
  const step = supplied ?? (cadence === "months" ? 1 : history[1]![0] - first);
  /** @param monthEnd - Whether to generate true month-end dates. @returns An anchored timeline for that rule. */
  const fromFirst = (monthEnd: boolean) => workbookForecastTimeline(first, first, 2, cadence, step, dateSystem, monthEnd);
  /** @param time - Expected value. @returns Tolerance for numeric arithmetic; calendar serials are compared exactly. */
  const tolerance = (time: number) => cadence === "periods" ? Math.max(Math.abs(time), step) * Number.EPSILON * 8 : 0;
  /** @param candidate - Period rule to test. @returns Whether all source periods follow this rule. */
  function matches(candidate: ReturnType<typeof fromFirst>): boolean {
    return history.every(([time], index) => index === 0
      || Math.abs(time - candidate.project(index).time) <= tolerance(time));
  }
  let timeline = fromFirst(false);
  if (!matches(timeline)) {
    if (cadence !== "months" || advanceMonth(first, 0, dateSystem, true) !== first) {
      throw new WorkbookError("invalid-input", "Seasonal forecasts require a consistent interval between historical observations.");
    }
    timeline = fromFirst(true);
    if (!matches(timeline)) throw new WorkbookError("invalid-input", "The selected monthly series does not follow a regular date or month-end pattern.");
  }
  return {
    step,
    /** @param index - Zero-based historical index. @returns Expected period compared by the workbook formulas. */
    expected(index: number) {
      const point = index === 0 ? { time: first, formula: "=A2" } : timeline.project(index);
      return { ...point, tolerance: tolerance(point.time) };
    },
    /** @param period - One-based future period. @returns Advanced date and its native formula. */
    project(period: number) { return timeline.project(history.length - 1 + period); }
  };
}

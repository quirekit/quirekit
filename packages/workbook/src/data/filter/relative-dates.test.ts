import { expect, it } from "vitest";
import { formatWorkbookDate } from "../../model/date";
import type { WorkbookRelativeDatePreset } from "../types";
import { workbookRelativeDateWindow } from "./relative-dates";

it.each([
  ["yesterday", "2024-02-28", "2024-02-29"], ["today", "2024-02-29", "2024-03-01"],
  ["tomorrow", "2024-03-01", "2024-03-02"],
  ["lastWeek", "2024-02-18", "2024-02-25"], ["thisWeek", "2024-02-25", "2024-03-03"],
  ["nextWeek", "2024-03-03", "2024-03-10"],
  ["lastMonth", "2024-01-01", "2024-02-01"], ["thisMonth", "2024-02-01", "2024-03-01"],
  ["nextMonth", "2024-03-01", "2024-04-01"],
  ["lastQuarter", "2023-10-01", "2024-01-01"], ["thisQuarter", "2024-01-01", "2024-04-01"],
  ["nextQuarter", "2024-04-01", "2024-07-01"],
  ["lastYear", "2023-01-01", "2024-01-01"], ["thisYear", "2024-01-01", "2025-01-01"],
  ["nextYear", "2025-01-01", "2026-01-01"]
] as const satisfies readonly (readonly [WorkbookRelativeDatePreset, string, string])[])(
  "resolves %s around a leap day in both workbook date systems",
  (preset, start, end) => {
    const reference = new Date(2024, 1, 29, 23, 45);
    for (const system of ["1900", "1904"] as const) {
      const window = workbookRelativeDateWindow(preset, reference, system);
      expect([formatWorkbookDate(window.start, system), formatWorkbookDate(window.end, system)]).toEqual([start, end]);
    }
  }
);

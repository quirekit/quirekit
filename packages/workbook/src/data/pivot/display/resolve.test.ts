import { describe, expect, it } from "vitest";
import { planWorkbookPivot } from "../plan";
import type { WorkbookPivotCache, WorkbookPivotLayout, WorkbookPivotPlan } from "../types";
import type { WorkbookPivotDisplay } from "./types";

const cache: WorkbookPivotCache = {
  fields: ["Region", "City", "Quarter", "Amount", "Channel"],
  records: [
    ["East", "A", "Q1", 30, "Retail"], ["East", "B", "Q1", 10, "Retail"], ["East", "A", "Q2", 60, "Retail"],
    ["West", "C", "Q1", 40, "Retail"], ["West", "C", "Q2", -60, "Retail"], ["West", "D", "Q2", 0, "Retail"],
    ["East", "A", "Q1", 500, "Wholesale"]
  ]
};
const anchor = { sheetId: "report", row: 0, column: 0 };

/** @param display - Per-measure display, if selected. @param layout - Alternate visible totals or axis placement.
 * @returns The report restricted to retail records, with no visible subtotal. */
function plan(display: WorkbookPivotDisplay | undefined, layout?: Partial<WorkbookPivotLayout>): WorkbookPivotPlan {
  return planWorkbookPivot(cache, { rowFields: [0, 1], columnFields: [2],
    values: [{ field: 3, aggregate: "sum", display }], filters: [{ field: 4, equals: "Retail" }],
    totalRow: false, totalColumn: false, ...layout }, anchor);
}

/** @param plan - Projected table. @param row - Labels of the visible row. @param column - Visible column group.
 * @returns Its stored value as it enters the workbook. */
function result(plan: WorkbookPivotPlan, row: readonly string[], column: readonly string[]) {
  const rowIndex = plan.rowEntries.findIndex(({ group }) => JSON.stringify(group.items) === JSON.stringify(row));
  const columnIndex = plan.columnEntries.findIndex(({ group }) => JSON.stringify(group.items) === JSON.stringify(column));
  return plan.cells[plan.tableRange.startRow - plan.output.startRow + plan.headerRows + rowIndex]![plan.labelColumns + columnIndex];
}

describe("PivotTable values as", () => {
  it.each([
    [undefined, 30],
    [{ mode: "percentOfRow" }, 1 / 3],
    [{ mode: "percentOfCol" }, 3 / 8],
    [{ mode: "percentOfTotal" }, 3 / 8],
    [{ mode: "percentOfParentRow" }, 3 / 4],
    [{ mode: "percentOfParentCol" }, 1 / 3],
    [{ mode: "percentOfParent", baseField: 0 }, 3 / 4],
    [{ mode: "index" }, 1 / 3]
  ] as const)("calculates %j using filtered values even without visible totals", (display, expected) => {
    const report = plan(display);
    expect(result(report, ["East", "A"], ["Q1"])).toBeCloseTo(expected);
    expect(report.rowEntries.some(({ group }) => group.total || group.subtotal)).toBe(false);
    expect(report.columnEntries.some(({ group }) => group.total)).toBe(false);
  });

  it("distinguishes absent intersections, zero denominators and totals outside a selected base", () => {
    const percent = plan({ mode: "percentOfCol" }, { totalRow: true, totalColumn: true });
    expect(result(percent, ["West", "D"], ["Q1"])).toBe(0);
    expect(result(percent, ["East", "A"], ["Q2"])).toEqual({ kind: "error", code: "#DIV/0!" });
    expect(result(percent, [], [])).toBe(1);
    const parent = plan({ mode: "percentOfParent", baseField: 0 }, { totalRow: true, totalColumn: true });
    expect(result(parent, ["East", "B"], ["Q2"])).toBe(0);
    expect(result(parent, ["East", "A"], [])).toBeCloseTo(0.9);
    expect(result(parent, [], ["Q1"])).toBeNull();
  });

  it("requires the selected base field to be on an axis", () => {
    expect(() => plan({ mode: "percentOfParent", baseField: 4 })).toThrow(/基准字段/u);
  });
});

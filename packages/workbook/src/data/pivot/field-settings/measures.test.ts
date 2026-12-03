import { expect, it } from "vitest";
import { parseWorkbookRange } from "../../../model/range";
import { readWorkbookPivotDetails } from "../details";
import { planWorkbookPivot } from "../plan";
import type { WorkbookPivotLayout } from "../types";

const cache = { fields: ["区域", "渠道", "季度", "金额", "批次"], records: [
  ["华东", "线下", "Q1", 10, "A"], ["华东", "线上", "Q1", 30, "B"], ["华东", "线上", "Q2", 60, "A"],
  ["华北", "线下", "Q1", 50, "A"], ["华北", "线上", "Q2", 20, "B"], ["华北", "线上", "Q2", 40, "A"]
] };
const anchor = { sheetId: "report", row: 0, column: 0 };
const layout = { rowFields: [2, 4], columnFields: [0, 1], filters: [], values: [{ field: 3, aggregate: "sum" }],
  subtotals: [{ field: 2, aggregate: "automatic" }, { field: 0, aggregate: "average" }] } as const satisfies WorkbookPivotLayout;
const outer = { field: 2, filter: { kind: "value", measure: 0, operator: "greaterThan", first: 110 } } as const;
const inner = { field: 4, filter: { kind: "value", measure: 0, operator: "greaterThan", first: 25 } } as const;

it("evaluates measured filters in their saved order and leaves the other axis's blank intersections visible", () => {
  const baseline = planWorkbookPivot(cache, layout, anchor);
  const settings = { ...layout, fieldSettings: [outer, inner] } satisfies WorkbookPivotLayout;
  const selected = planWorkbookPivot(cache, settings, anchor);
  expect(selected.rowGroups.map(({ items }) => items)).toEqual([["Q2", "A"], ["Q2"], []]);
  expect(selected.columnGroups).toEqual(baseline.columnGroups);
  expect(selected.cells.at(-1)?.at(-1)).toBe(100);
  const total = { ...selected.output, startRow: selected.output.endRow, startColumn: selected.output.endColumn };
  expect(readWorkbookPivotDetails({ ...settings, id: "axis", name: "轴字段", source: parseWorkbookRange("source", "A1:E7"),
    output: selected.output, cache }, total)).toEqual([cache.records[2], cache.records[5]]);

  const none = planWorkbookPivot(cache, { ...layout, fieldSettings: [inner, outer] }, anchor);
  expect(none.rowGroups).toEqual([{ items: [], total: true }]);
  expect(none.columnGroups).toEqual(baseline.columnGroups);
  expect(none.cells.at(-1)?.at(-1)).toBeNull();
});

it("filters each parent prefix using raw results even with a different displayed subtotal or percentage", () => {
  const baseline = planWorkbookPivot(cache, layout, anchor);
  const selection = planWorkbookPivot(cache, { ...layout, fieldSettings: [
    { field: 0, filter: { kind: "value", measure: 0, operator: "notBetween", first: 95, second: 105 } }
  ] }, anchor);
  expect(selection.rowGroups).toEqual(baseline.rowGroups);
  expect(selection.columnGroups.map(({ items }) => items[0])).toEqual(["华北", "华北", "华北", undefined]);
  expect(selection.cells.at(-1)?.at(-1)).toBe(110);
  const percent = planWorkbookPivot(cache, { ...layout, values: [{ field: 3, aggregate: "sum", display: { mode: "percentOfTotal" } }],
    fieldSettings: [outer] }, anchor);
  expect(percent.rowGroups[0]?.items).toEqual(["Q2", "A"]);
  expect(percent.cells.at(-1)?.at(-1)).toBe(1);
});

it("applies cumulative percent and total ranked amounts, with all members tied at the limit", () => {
  const tied = { ...cache, records: [...cache.records.slice(0, -1), ["华北", "线上", "Q2", 10, "A"]] };
  const criteria = [
    { order: "top", unit: "percent", count: 55, total: 120 },
    { order: "top", unit: "percent", count: 60, total: 210 },
    { order: "top", unit: "sum", count: 150, total: 210 },
    { order: "bottom", unit: "items", count: 1, total: 90 }
  ] as const;
  for (const { order, unit, count, total } of criteria) {
    const plan = planWorkbookPivot(cache, { ...layout, fieldSettings: [
      { field: 2, filter: { kind: "rank", measure: 0, order, unit, count } }
    ] }, anchor);
    expect(plan.cells.at(-1)?.at(-1)).toBe(total);
  }
  const plan = planWorkbookPivot(tied, { ...layout, fieldSettings: [
    { field: 2, filter: { kind: "rank", measure: 0, order: "top", unit: "items", count: 1 } }
  ] }, anchor);
  expect(plan.cells.at(-1)?.at(-1)).toBe(180);
});

it("sorts sibling prefixes on a selected calculated measure without needing visible grand totals", () => {
  const plan = planWorkbookPivot(cache, { ...layout, totalColumn: false, totalRow: false,
    calculatedFields: [{ name: "差额", formula: "=0-金额" }],
    values: [...layout.values, { field: 5, aggregate: "sum" }],
    fieldSettings: [
      { field: 0, sort: { measure: 0, direction: "asc" } },
      { field: 2, sort: { measure: 1, direction: "asc" } },
      { field: 4, sort: { measure: 1, direction: "desc" } }
    ]
  }, anchor);
  expect(plan.columnGroups[0]?.items[0]).toBe("华东");
  expect(plan.rowGroups.filter(({ items }) => items.length === 2).map(({ items }) => items)).toEqual([
    ["Q2", "B"], ["Q2", "A"], ["Q1", "B"], ["Q1", "A"]
  ]);
});

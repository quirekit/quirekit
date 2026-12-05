import { expect, it } from "vitest";
import { parseWorkbookRange } from "../../../model/range";
import { readWorkbookPivotDetails } from "../details";
import { planWorkbookPivot } from "../plan";
import type { WorkbookPivotLayout } from "../types";

const cache = { fields: ["区域", "渠道", "季度", "金额", "批次"], records: [
  ["华北", "线下", "Q1", 50, "A"], ["华东", "线下", "Q1", 10, "A"], ["华北", "线上", "Q1", 30, "B"],
  ["华北", "线下", "Q2", 100, "A"], ["华东", "线上", "Q2", 20, "B"]
] };

const layout = { rowFields: [2, 4], columnFields: [0, 1], filters: [], values: [{ field: 3, aggregate: "sum" }],
  subtotals: [{ field: 2, aggregate: "automatic" }] } as const satisfies WorkbookPivotLayout;
const anchor = { sheetId: "report", row: 0, column: 0 };

it("filters totals and drill-down by typed source members outside the report layout", () => {
  const source = { fields: ["来源", "季度", "金额"], records: [[1, "Q1", 50], ["1", "Q1", 10],
    [true, "Q1", 30], [null, "Q2", 40], ["1", "Q2", 20]] };
  const settings = { rowFields: [1], columnFields: [], filters: [], values: [{ field: 2, aggregate: "sum" }],
    fieldSettings: [{ field: 0, filter: { kind: "members", mode: "include", items: [1, null] } }] } as const satisfies WorkbookPivotLayout;
  const plan = planWorkbookPivot(source, settings, anchor);
  expect(plan.layout.filters).toEqual([]);
  expect(plan.rowGroups.map(({ items }) => items)).toEqual([["Q1"], ["Q2"], []]);
  expect(plan.cells.at(-1)?.at(-1)).toBe(90);
  const total = { ...plan.output, startRow: plan.output.endRow, startColumn: plan.output.endColumn };
  expect(readWorkbookPivotDetails({ ...settings, id: "source-members", name: "源字段筛选", source: parseWorkbookRange("source", "A1:C6"),
    output: plan.output, cache: source }, total)).toEqual([source.records[0], source.records[3]]);
  const empty = planWorkbookPivot(source, { ...settings,
    fieldSettings: [{ field: 0, filter: { kind: "members", mode: "include", items: [] } }] }, anchor);
  expect(empty.rowGroups).toEqual([{ items: [], total: true }]);
  expect(empty.cells.at(-1)?.at(-1)).toBeNull();
});

it("intersects typed member and label filters across axes and uses the same records for drill-down", () => {
  const settings = { ...layout, fieldSettings: [
    { field: 0, filter: { kind: "members", mode: "exclude", items: ["华北"] } },
    { field: 2, filter: { kind: "label", operator: "contains", first: "1" } }
  ] } as const satisfies WorkbookPivotLayout;
  const plan = planWorkbookPivot(cache, settings, anchor);
  expect(plan.rowGroups.map(({ items }) => items)).toEqual([["Q1", "A"], ["Q1"], []]);
  expect(plan.columnGroups.map(({ items }) => items)).toEqual([["华东", "线下"], []]);
  expect(plan.cells.at(-1)?.at(-1)).toBe(10);
  const total = { ...plan.output, startRow: plan.output.endRow, startColumn: plan.output.endColumn };
  expect(readWorkbookPivotDetails({ ...settings, id: "axis", name: "轴字段", source: parseWorkbookRange("source", "A1:E6"),
    output: plan.output, cache }, total)).toEqual([cache.records[1]]);
});

it("orders each sibling group independently and keeps the unaffected axis visible with no matching records", () => {
  const ordered = planWorkbookPivot(cache, { ...layout, fieldSettings: [{ field: 4, sort: "desc" }] }, anchor);
  expect(ordered.rowGroups.filter(group => group.items.length === 2).map(group => group.items)).toEqual([
    ["Q1", "B"], ["Q1", "A"], ["Q2", "B"], ["Q2", "A"]
  ]);
  expect(ordered.cells.at(-1)?.at(-1)).toBe(210);
  const empty = planWorkbookPivot(cache, { ...layout, fieldSettings: [
    { field: 4, filter: { kind: "members", mode: "include", items: [] } }
  ] }, anchor);
  expect(empty.rowGroups).toEqual([{ items: [], total: true }]);
  expect(empty.columnGroups).toEqual(ordered.columnGroups);
  expect(empty.cells.at(-1)?.at(-1)).toBeNull();
});

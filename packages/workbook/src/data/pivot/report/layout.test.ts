import { expect, it } from "vitest";
import { parseWorkbookRange } from "../../../model/range";
import { readWorkbookPivotDetails } from "../details";
import { planWorkbookPivot } from "../plan";
import type { WorkbookPivotLayout } from "../types";

const anchor = { sheetId: "report", row: 0, column: 0 };
const cache = { fields: ["区域", "批次", "金额"], records: [["北", 1, 50], ["北", 2, 40], ["南", 1, 120]] };
const layout = { rowFields: [0, 1], columnFields: [], filters: [], values: [{ field: 2, aggregate: "sum", caption: "合计金额" }],
  subtotals: [{ field: 0, aggregate: "automatic" }] } as const satisfies WorkbookPivotLayout;

it("places group totals below tabular details and above outline details", () => {
  const tabular = planWorkbookPivot(cache, { ...layout, reportLayout: { form: "tabular", repeatLabels: false } }, anchor);
  expect(tabular.cells.slice(1, 4)).toEqual([["北", 1, 50], [null, 2, 40], ["北 汇总", null, 90]]);
  const outline = planWorkbookPivot(cache, { ...layout, reportLayout: { form: "outline", repeatLabels: true } }, anchor);
  expect(outline.cells.slice(1, 4)).toEqual([["北", null, 90], ["北", 1, 50], ["北", 2, 40]]);
  expect(outline.cells.at(-1)).toEqual(["总计", null, 210]);
});

it("keeps compact hierarchy without changing typed labels or creating hidden subtotals", () => {
  const compact = planWorkbookPivot(cache, { ...layout, subtotals: [], reportLayout: { form: "compact", repeatLabels: false } }, anchor);
  expect(compact.labelColumns).toBe(1);
  expect(compact.cells).toEqual([
    ["行标签", "合计金额"], ["北", null], [1, 50], [2, 40], ["南", null], [1, 120], ["总计", 210]
  ]);
  expect(compact.compactLabels).toEqual({ column: 0, indents: [0, 1, 1, 0, 1, 0] });
});

it("keeps headings singular before a row Values axis and resolves only actual results to details", () => {
  const settings = { ...layout, subtotals: [], reportLayout: { form: "compact", repeatLabels: false },
    valuesAxis: { axis: "row", position: 2 }, values: [...layout.values, { field: 2, aggregate: "max", caption: "最大金额" }] } as const;
  const plan = planWorkbookPivot(cache, settings, anchor);
  expect(plan.cells.slice(0, 4)).toEqual([
    ["行标签", "值", null], ["北", null, null], [1, "合计金额", 50], [1, "最大金额", 50]
  ]);
  const table = { ...settings, id: "details", name: "实验", cache, output: plan.output, source: parseWorkbookRange("orders", "A1:C4") };
  expect(() => readWorkbookPivotDetails(table, parseWorkbookRange("report", "C2"))).toThrow(/没有可展开/u);
  expect(readWorkbookPivotDetails(table, parseWorkbookRange("report", "C3"))).toEqual([cache.records[0]]);
});

const crossTab = { fields: ["季度", "批次", "渠道", "区域", "金额"], records: [
  ["Q1", "A", "线上", "北", 0], ["Q1", "B", "线下", "南", 40], ["Q2", "A", "线上", "北", 120]
] };

it("deduplicates group separators and keeps them after folded rows and subtotals", () => {
  const settings: WorkbookPivotLayout = {
    rowFields: [0, 1, 2], columnFields: [3], filters: [], values: [{ field: 4, aggregate: "sum" }],
    reportLayout: { form: "tabular", repeatLabels: false },
    reportPresentation: { blankRows: true, empty: { enabled: true, text: "待补" } }
  };
  const plan = planWorkbookPivot(crossTab, settings, anchor);
  expect(plan.cells.slice(2)).toEqual([
    ["Q1", "A", "线上", 0, "待补", 0], Array(6).fill(null),
    [null, "B", "线下", "待补", 40, 40], Array(6).fill(null),
    ["Q2", "A", "线上", 120, "待补", 120], Array(6).fill(null),
    ["总计", null, null, 120, 40, 160]
  ]);
  expect(plan.rowEntries.filter(({ group }) => group.blank).map(({ group }) => group.items)).toEqual([
    ["Q1", "A"], ["Q1", "B"], ["Q2", "A"]
  ]);
  const folded = planWorkbookPivot(crossTab, { ...settings, collapsedItems: [{ field: 0, items: ["Q1"] }],
    subtotals: [{ field: 0, aggregate: "automatic" }] }, anchor);
  expect(folded.cells.slice(2)).toEqual([
    ["Q1", null, null, 0, 40, 40], Array(6).fill(null), ["Q2", "A", "线上", 120, "待补", 120],
    Array(6).fill(null), ["Q2 汇总", null, null, 120, "待补", 120], Array(6).fill(null),
    ["总计", null, null, 120, 40, 160]
  ]);
  expect(planWorkbookPivot(crossTab, { ...settings, rowFields: [0] }, anchor).cells).toHaveLength(5);
});

it("keeps caption values out of statistics and checks the underlying number for drill-down", () => {
  const settings: WorkbookPivotLayout = {
    rowFields: [0, 1], columnFields: [3], filters: [],
    values: [{ field: 4, aggregate: "sum" }, { field: 4, aggregate: "average" }, { field: 5, aggregate: "sum" }],
    calculatedFields: [{ name: "复核", formula: "=金额/(金额-金额)" }],
    reportPresentation: { empty: { enabled: true, text: "00" }, error: { enabled: true, text: "99" } }
  };
  const plan = planWorkbookPivot(crossTab, settings, anchor);
  expect(plan.cells[3]?.slice(2, 8)).toEqual([0, 0, 99, 0, 0, 99]);
  const table = { ...settings, id: "details", name: "实验", cache: crossTab, output: plan.output,
    source: parseWorkbookRange("orders", "A1:E4") };
  expect(readWorkbookPivotDetails(table, parseWorkbookRange("report", "C4"))).toEqual([crossTab.records[0]]);
  for (const cell of ["E4", "F4", "G4"]) {
    expect(() => readWorkbookPivotDetails(table, parseWorkbookRange("report", cell))).toThrow(/没有可展开/u);
  }
  const raw = planWorkbookPivot(crossTab, { ...settings,
    reportPresentation: { empty: { enabled: false, text: "待补" }, error: { enabled: false, text: "需核对" } } }, anchor);
  const error = { kind: "error", code: "#DIV/0!" };
  expect(raw.cells[3]?.slice(2, 8)).toEqual([0, 0, error, 0, error, error]);
  expect(raw.cells.at(-1)?.at(-3)).toBe(160);
});

it("retains a per-field separator after all measure rows for a group", () => {
  const plan = planWorkbookPivot(cache, { ...layout, valuesAxis: { axis: "row", position: 1 },
    values: [...layout.values, { field: 2, aggregate: "max", caption: "最大金额" }],
    reportPresentation: { blankRows: [{ field: 0 }] } }, anchor);
  expect(plan.rowEntries.flatMap(({ group, measure }, index) => group.blank ? [{ index, items: group.items, measure }] : [])).toEqual([
    { index: 6, items: ["北"], measure: undefined }, { index: 11, items: ["南"], measure: undefined }
  ]);
  expect(plan.cells[7]).toEqual(Array(4).fill(null));
  expect(plan.cells[12]).toEqual(Array(4).fill(null));
  expect(plan.cells.at(-1)?.at(-1)).toBe(120);
});

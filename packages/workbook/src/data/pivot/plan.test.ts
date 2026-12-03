import { expect, it } from "vitest";
import { workbookDateSerial } from "../../model/date";
import { parseWorkbookRange } from "../../model/range";
import { readWorkbookPivotCache } from "./cache";
import { readWorkbookPivotDetails } from "./details";
import { planWorkbookPivot } from "./plan";
import type { WorkbookPivotLayout } from "./types";

const source = parseWorkbookRange("orders", "A1:E5");
const input = [
  ["地区", "状态", "渠道", "应收", "实收"],
  ["华南", "已结清", "线上", 1000, 1000],
  ["华东", "部分回款", "线上", 250, 200],
  ["华东", "已结清", "门店", 120, 120],
  ["华南", "部分回款", "线上", 340, 120]
] as const;
const target = { sheetId: "report", row: 0, column: 0 };

it("cross-tabulates separate measures and computes totals from the filtered source records", () => {
  const cache = readWorkbookPivotCache(source, ({ row, column }) => ({ status: "value", value: input[row]![column]! }));
  const plan = planWorkbookPivot(cache, {
    rowFields: [0], columnFields: [1], filters: [{ field: 2, equals: "线上" }],
    values: [{ field: 3, aggregate: "sum" }, { field: 4, aggregate: "average" }]
  }, target);
  expect(plan.output).toEqual(parseWorkbookRange("report", "A1:G8"));
  expect(plan.tableRange).toEqual(parseWorkbookRange("report", "A3:G8"));
  expect(plan.cells[0]).toEqual(["渠道", "线上", null, null, null, null, null]);
  expect(plan.cells.slice(-3)).toEqual([
    ["华南", 1000, 1000, 340, 120, 1340, 560],
    ["华东", null, null, 250, 200, 250, 200],
    ["总计", 1000, 1000, 590, 160, 1590, 440]
  ]);
});

it.each([["row", "D6", "D9", "E9"], ["column", "C7", "C8", "F8"]] as const)(
  "finds detail, column total, and grand total records with Values on the %s axis", (axis, detail, columnTotal, total) => {
    const cache = { fields: input[0], records: input.slice(1) };
    const layout: WorkbookPivotLayout = { rowFields: [0], columnFields: [1], filters: [{ field: 2, equals: "线上" }],
      values: [{ field: 3, aggregate: "sum" }, { field: 4, aggregate: "average" }], valuesAxis: { axis, position: 0 } };
    const { output } = planWorkbookPivot(cache, layout, target);
    const table = { ...layout, source, output, cache, id: "test-details", name: "回款分布" };
    expect(readWorkbookPivotDetails(table, parseWorkbookRange("report", detail))).toEqual([input[2]]);
    expect(readWorkbookPivotDetails(table, parseWorkbookRange("report", columnTotal))).toEqual([input[2], input[4]]);
    expect(readWorkbookPivotDetails(table, parseWorkbookRange("report", total))).toEqual([input[1], input[2], input[4]]);
  }
);

it("keeps typed labels and counts nonblank values separately from numeric values", () => {
  const cache = { fields: ["类别", "记录"], records: [
    ["East", 0], ["east", ""], ["0007", "007"], [7, 1], [null, null]
  ] };
  const plan = planWorkbookPivot(cache, {
    rowFields: [0], columnFields: [], filters: [],
    values: [{ field: 1, aggregate: "count" }, { field: 1, aggregate: "countNumbers" }]
  }, target);
  expect(plan.cells.slice(1)).toEqual([
    ["East", 2, 1], ["0007", 1, 0], [7, 1, 1], ["(空白)", 0, 0], ["总计", 4, 2]
  ]);
});

it("keeps adjacent child groups under the same parent in first-observed order", () => {
  const data = { fields: ["地区", "渠道", "金额"], records: [
    ["华南", "直营网", 500], ["华东", "代理", 200], ["华南", "门店", 300], ["华东", "门店", 70]
  ] };
  const plan = planWorkbookPivot(data, {
    rowFields: [0, 1], columnFields: [], filters: [], values: [{ field: 2, aggregate: "sum" }]
  }, target);
  expect(plan.cells.slice(1)).toEqual([
    ["华南", "直营网", 500], ["华南", "门店", 300], ["华东", "代理", 200], ["华东", "门店", 70], ["总计", null, 1070]
  ]);
});

const regional = { fields: ["地区", "渠道", "季度", "批次", "金额"], records: [
  ["华东", "线下", "Q1", "A", 10], ["华东", "线上", "Q1", "B", 30], ["华东", "线上", "Q2", "A", 60],
  ["华北", "线下", "Q1", "A", 50], ["华北", "线上", "Q2", "B", 20], ["华北", "线上", "Q2", "A", 40]
] };

it("adds one trailing automatic subtotal per outer group using each measure's raw records", () => {
  const layout: WorkbookPivotLayout = {
    rowFields: [0, 1], columnFields: [], filters: [], totalRow: false,
    values: [{ field: 4, aggregate: "sum" }, { field: 4, aggregate: "average" }],
    subtotals: [{ field: 0, aggregate: "automatic" }, { field: 1, aggregate: "automatic" }]
  };
  const plan = planWorkbookPivot(regional, layout, target);
  expect(plan.cells.slice(1)).toEqual([
    ["华东", "线下", 10, 10], ["华东", "线上", 90, 45], ["华东 汇总", null, 100, 100 / 3],
    ["华北", "线下", 50, 50], ["华北", "线上", 60, 30], ["华北 汇总", null, 110, 110 / 3]
  ]);
  expect(readWorkbookPivotDetails({ ...layout, source: parseWorkbookRange("orders", "A1:E7"), output: plan.output,
    cache: regional, id: "test-subtotal", name: "小计明细" }, parseWorkbookRange("report", "D4"))).toEqual(regional.records.slice(0, 3));
});

it("uses a column's explicit aggregation in automatic subtotal crossings and leaves conflicting crossings empty", () => {
  const settings = {
    rowFields: [2, 3], columnFields: [0, 1], filters: [],
    values: [{ field: 4, aggregate: "sum" as const }]
  };
  const automatic = planWorkbookPivot(regional, { ...settings, subtotals: [
    { field: 2, aggregate: "automatic" }, { field: 0, aggregate: "average" }
  ] }, target);
  const explicit = planWorkbookPivot(regional, { ...settings, subtotals: [
    { field: 2, aggregate: "max" }, { field: 0, aggregate: "average" }
  ] }, target);
  expect(automatic.cells[5]).toEqual(["Q1 汇总", null, 10, 30, 20, 50, null, 50, 90]);
  expect(explicit.cells[5]).toEqual(["Q1 最大值", null, 10, 30, null, 50, null, null, 50]);
  expect(explicit.cells.at(-1)).toEqual(["总计", null, 10, 90, 100 / 3, 50, 60, 110 / 3, 210]);
});

it("groups measure rows within the preceding dimension and appends its subtotal after both measures", () => {
  const plan = planWorkbookPivot(regional, {
    rowFields: [0, 1], columnFields: [], filters: [], totalRow: false,
    values: [{ field: 4, aggregate: "sum" }, { field: 4, aggregate: "average" }],
    valuesAxis: { axis: "row", position: 1 }, subtotals: [{ field: 0, aggregate: "automatic" }]
  }, target);
  expect(plan.output).toEqual(parseWorkbookRange("report", "A1:D13"));
  expect(plan.cells.slice(0, 7)).toEqual([
    ["地区", "值", "渠道", null],
    ["华东", "求和项: 金额", "线下", 10], ["华东", "求和项: 金额", "线上", 90],
    ["华东", "平均值项: 金额", "线下", 10], ["华东", "平均值项: 金额", "线上", 45],
    ["华东 汇总", "求和项: 金额", null, 100], ["华东 汇总", "平均值项: 金额", null, 100 / 3]
  ]);
});

it("writes columns grouped by measure with typed labels and a total for each measure", () => {
  const plan = planWorkbookPivot({ fields: ["客户", "净额", "两倍"], records: [
    ["Alpha", 125, 250], ["Beta", 50, 100], ["Gamma", 75, 150]
  ] }, {
    rowFields: [], columnFields: [0], filters: [], values: [{ field: 2, aggregate: "sum" }, { field: 1, aggregate: "sum" }],
    valuesAxis: { axis: "column", position: 0 }
  }, target);
  expect(plan.cells.at(-1)).toEqual([250, 100, 150, 125, 50, 75, 500, 250]);
  expect(plan.cells[1]?.[3]).toBe("求和项: 净额");
  expect(plan.cells[2]?.slice(0, 3)).toEqual(["Alpha", "Beta", "Gamma"]);
});

it("retains a single measure's row preference and rejects a position outside its axis", () => {
  const cache = { fields: ["客户", "金额"], records: [["Alpha", 125], ["Beta", 50]] };
  const settings = { rowFields: [], columnFields: [0], filters: [], values: [{ field: 1, aggregate: "sum" as const }] };
  const plan = planWorkbookPivot(cache, { ...settings, valuesAxis: { axis: "row", position: 0 } }, target);
  expect(plan.labelColumns).toBe(1);
  expect(plan.cells.at(-1)).toEqual(["求和项: 金额", 125, 50, 175]);
  expect(() => planWorkbookPivot(cache, { ...settings, valuesAxis: { axis: "row", position: 1 } }, target))
    .toThrow(expect.objectContaining({ code: "invalid-input" }));
});

it("computes product and sample and population statistics from numeric records", () => {
  const plan = planWorkbookPivot({
    fields: ["地区", "金额"], records: [["华东", 1], ["华东", 3], ["华东", null], ["华东", "5"], ["华北", 2]]
  }, {
    rowFields: [0], columnFields: [], filters: [], totalRow: false,
    values: (["product", "stdev", "stdevp", "variance", "variancep"] as const).map(aggregate => ({ field: 1, aggregate }))
  }, target);
  expect(plan.cells.slice(1)).toEqual([["华东", 3, Math.SQRT2, 1, 2, 1], ["华北", 2, null, 0, null, 0]]);
});

it("checks unsupported formula results and duplicate header names before planning", () => {
  expect(() => readWorkbookPivotCache(source, ({ row }) =>
    row === 0 ? { status: "value", value: "字段" } : { status: "value", value: 1 }))
    .toThrow(expect.objectContaining({ code: "invalid-input" }));
  expect(() => readWorkbookPivotCache(source, ({ row, column }) => row === 0
    ? { status: "value", value: String(column) } : { status: "error", code: "#REF!" }))
    .toThrow(expect.objectContaining({ code: "calculation-unavailable" }));
});

it.each(["1900", "1904"] as const)("groups leap days and clock components in the %s workbook calendar", dateSystem => {
  const leap = workbookDateSerial(2024, 2, 29, dateSystem);
  const anniversary = workbookDateSerial(2025, 2, 28, dateSystem);
  const cache = { fields: ["日期", "金额"], dateSystem, dateFields: [0], records: [
    [leap - 1 + 33_300 / 86_400, 10], [leap - 1 + 33_301 / 86_400, 20],
    [leap + 86_399 / 86_400, 40], [leap + 1, 80], [anniversary + 33_300 / 86_400, 160]
  ] };
  const settings = { rowFields: [0], columnFields: [], filters: [], values: [{ field: 1, aggregate: "sum" as const }] };
  const daily = planWorkbookPivot(cache, { ...settings, dateGroups: [{ field: 0, units: ["days"] }] }, target);
  expect(daily.cells.slice(1)).toEqual([["2月28日", 190], ["2月29日", 40], ["3月1日", 80], ["总计", 310]]);
  const clock = planWorkbookPivot(cache, { ...settings,
    dateGroups: [{ field: 0, units: ["days", "hours", "minutes", "seconds"] }] }, target);
  expect(clock.cells.slice(1)).toEqual([
    ["2月28日", "09", "15", "00", 170], ["2月28日", "09", "15", "01", 20],
    ["2月29日", "23", "59", "59", 40], ["3月1日", "00", "00", "00", 80], ["总计", null, null, null, 310]
  ]);
  const interval = planWorkbookPivot(cache, { ...settings,
    dateGroups: [{ field: 0, units: ["days"], daysPerGroup: 2, start: "2024-02-28", end: "2024-03-01" }] }, target);
  expect(interval.cells.slice(1)).toEqual([
    ["2024-02-28 – 2024-02-29", 70], ["2024-03-01 – 2024-03-01", 80], [">2024-03-01", 160], ["总计", 310]
  ]);
});

it("groups numeric data by exact decimal boundaries while retaining original detail values", () => {
  const data = { fields: ["价格", "权重"], records: [
    [0, 1], [0.1, 2], [0.19999999999999996, 4], [0.2, 8], [0.3, 16],
    [0.39999999999999997, 32], [0.4, 64], [0.5, 128], [0.6, 256]
  ] };
  const layout: WorkbookPivotLayout = { rowFields: [0], columnFields: [], filters: [],
    values: [{ field: 1, aggregate: "sum" }], numberGroups: [{ field: 0, start: 0.1, end: 0.5, interval: 0.1 }] };
  const plan = planWorkbookPivot(data, layout, target);
  expect(plan.cells.slice(1)).toEqual([
    ["<0.1", 1], ["0.1-0.2", 6], ["0.2-0.3", 8], ["0.3-0.4", 48], ["0.4-0.5", 192], [">0.5", 256], ["总计", 511]
  ]);
  expect(readWorkbookPivotDetails({ ...layout, id: "price-pivot", name: "按价格", source: parseWorkbookRange("orders", "A1:B10"),
    output: plan.output, cache: data }, parseWorkbookRange("report", "B5"))).toEqual([data.records[4], data.records[5]]);
});

it("groups named typed members, displays their labels once, and uses the original records for details", () => {
  const cache = { fields: ["城市", "金额"], records: [
    ["Shenzhen", 10], ["Guangzhou", 20], ["shenzhen", 5], ["Hangzhou", 40], ["Nanjing", 80], [1, 160], ["1", 320]
  ] };
  const memberGroups = [{ field: 0, caption: "区域", groups: [
    { name: "南方", members: ["SHENZHEN", "Guangzhou"] }, { name: "东部", members: ["Hangzhou", "Nanjing"] },
    { name: "数字", members: [1] }
  ] }];
  const layout: WorkbookPivotLayout = { rowFields: [0], columnFields: [], filters: [], memberGroups,
    values: [{ field: 1, aggregate: "sum" }] };
  const expanded = planWorkbookPivot(cache, layout, target);
  expect(expanded.cells).toEqual([
    ["区域", "城市", "求和项: 金额"], ["南方", "Shenzhen", 15], [null, "Guangzhou", 20],
    ["东部", "Hangzhou", 40], [null, "Nanjing", 80], ["数字", 1, 160], ["1", "1", 320], ["总计", null, 635]
  ]);
  const summary = { ...layout, memberGroups: [{ ...memberGroups[0]!, showMembers: false }] };
  const collapsed = planWorkbookPivot(cache, summary, target);
  expect(collapsed.cells.slice(1)).toEqual([["南方", 35], ["东部", 120], ["数字", 160], ["1", 320], ["总计", 635]]);
  expect(readWorkbookPivotDetails({ ...summary, id: "city-pivot", name: "按区域", source: parseWorkbookRange("orders", "A1:B8"),
    output: collapsed.output, cache }, parseWorkbookRange("report", "B2"))).toEqual([cache.records[0], cache.records[1], cache.records[2]]);
});

it.each(["1900", "1904"] as const)("groups clock values from the %s date system without folding durations", dateSystem => {
  const time = [0, 1, 899.9, 900, 35999, 86399].map(seconds => seconds / 86400);
  const rows = [["Time", "Elapsed", "Amount"], ...time.map((value, index) => [value, 1 + value, 2 ** index])];
  const source = parseWorkbookRange("source", "A1:C7");
  const cache = readWorkbookPivotCache(source, ({ row, column }) => ({ status: "value", value: rows[row]![column]! }), {
    dateSystem, numberFormat: ({ column }) => column === 0 ? "[Blue]hh:mm:ss.00" : column === 1 ? "[h]:mm:ss" : undefined
  });
  expect(cache.timeFields).toEqual([0]);
  expect(cache.dateFields).toBeUndefined();
  const layout: WorkbookPivotLayout = { rowFields: [0], columnFields: [], filters: [], values: [{ field: 2, aggregate: "sum" }] };
  const fixed = planWorkbookPivot(cache, { ...layout, dateGroups: [{ field: 0, units: ["hours", "minutes"], start: "00:00:01", end: "09:59:59" }] }, target);
  expect(fixed.rowGroups.map(group => group.items)).toEqual([
    ["<00:00:01", "<00:00:01"], ["00", "00"], ["00", "14"], ["00", "15"], ["09", "59"], [">09:59:59", ">09:59:59"], []
  ]);
  expect(fixed.cells.at(-1)?.at(-1)).toBe(63);
  const midnight = planWorkbookPivot(cache, { ...layout, dateGroups: [{ field: 0, units: ["seconds"], end: "00:00:00" }] }, target);
  expect(midnight.rowGroups.map(group => group.items)).toEqual([["00"], [">00:00:00"], []]);
  expect(() => planWorkbookPivot(cache, { ...layout, dateGroups: [{ field: 0, units: ["days"] }] }, target)).toThrow(/时间/);
  expect(() => planWorkbookPivot(cache, { ...layout, rowFields: [1], dateGroups: [{ field: 1, units: ["hours"] }] }, target)).toThrow();
  const duration = planWorkbookPivot(cache, { ...layout, rowFields: [1], numberGroups: [{ field: 1, interval: 0.5 }] }, target);
  expect(duration.numberFields[0]?.start).toBe(1);
});

it("summarizes nested named groups, including unassigned child groups, without changing detail records", () => {
  const cache = { fields: ["City", "Amount"], records: [
    ["Shenzhen", 10], ["Guangzhou", 20], ["Hangzhou", 40], ["Nanjing", 80], ["Chengdu", 160], ["Kunming", 320]
  ] };
  const group = { field: 0, caption: "Region", showMembers: false, groups: [
    { name: "South", members: ["Shenzhen", "Guangzhou"] }, { name: "East", members: ["Hangzhou", "Nanjing"] },
    { name: "Inland", members: ["Chengdu", "Kunming"] }
  ] };
  const parents = [{ caption: "Market", groups: [{ name: "Coastal", members: ["Shenzhen", "Guangzhou", "Hangzhou", "Nanjing"] }] }];
  const layout = { rowFields: [0], columnFields: [], filters: [], memberGroups: [{ ...group, parents }],
    values: [{ field: 1, aggregate: "sum" as const }], subtotals: [{ field: 0, aggregate: "automatic" as const }] };
  const plan = planWorkbookPivot(cache, layout, target);
  expect(plan.memberFields.map(({ name }) => name)).toEqual(["Region", "Market"]);
  expect(plan.expansionPoints).toEqual(expect.arrayContaining([
    expect.objectContaining({ field: 0, level: "members", memberLevel: 2, item: "Coastal" })
  ]));
  expect(plan.cells).toEqual(expect.arrayContaining([["Coastal 汇总", null, 150], ["Inland", "Inland", 480]]));
  const folded = planWorkbookPivot(cache, { ...layout, collapsedItems: [{ field: 0, level: "members", memberLevel: 2, items: ["Coastal"] }] }, target);
  expect(folded.cells).toEqual(expect.arrayContaining([["Coastal", null, 150], ["总计", null, 630]]));
  expect(folded.cells.flat()).not.toContain("South");
  expect(() => planWorkbookPivot(cache, { ...layout, memberGroups: [{ ...group, parents: [
    { caption: "Market", groups: [{ name: "Partial", members: ["Shenzhen", "Hangzhou"] }] }
  ] }] }, target)).toThrow(/下层/);
});

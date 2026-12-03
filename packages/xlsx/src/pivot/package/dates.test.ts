import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, workbookDateSerial, type WorkbookCommandCall, type WorkbookSession } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const producerFixture = new URL("../../../test/fixtures/native-pivot-date-groups.xlsx", import.meta.url);
const dailyFixture = new URL("../../../test/fixtures/native-pivot-day-groups.xlsx", import.meta.url);
const refreshedFixture = new URL("../../../test/fixtures/native-pivot-fixed-date-window.xlsx", import.meta.url);

/** @param workbook - Current session. @param commands - Edits sharing one revision. @returns Published receipt. */
function edit(workbook: WorkbookSession, ...commands: WorkbookCommandCall[]) {
  const baseRevision = workbook.revision;
  return workbook.commit(workbook.prepare({ baseRevision, operationId: "calendar-pivot-" + baseRevision, commands }).id);
}

it("reopens a WPS calendar hierarchy and retains native labels after changing the source", async () => {
  const file = openXlsx("Calendar.xlsx", readFileSync(producerFixture));
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const table = workbook.pivotTables()[0]!;
    expect(table).toMatchObject({ rowFields: [0], cache: { dateFields: [0], dateSystem: "1900" }, dateGroups: [
      { field: 0, units: ["years", "quarters", "months"], labels: { start: "2025-11-03", end: "2026-11-27" } }
    ] });
    await edit(workbook, { name: "setCells", target: parseWorkbookRange(table.source.sheetId, "C2"),
      params: { cells: [[{ kind: "value", value: 90 }]] } },
    { name: "refreshPivotTable", target: table.output, params: { id: table.id } });
    const reopened = openXlsx("Refreshed.xlsx", file.write(workbook.snapshot()));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]?.dateGroups).toEqual(table.dateGroups);
    expect(reopened.snapshot.sheets[1]!.cells).toEqual(expect.arrayContaining([
      { row: 1, column: 1, input: { kind: "value", value: "第四季" } },
      { row: 1, column: 3, input: { kind: "value", value: 130 } },
      { row: 6, column: 3, input: { kind: "value", value: 410 } }
    ]));
  } finally { await workbook.close(); }
});

it.each(["1900", "1904"] as const)("writes native date groups, fixed bounds and %s date-time records independently of value fields", async dateSystem => {
  const dates = [workbookDateSerial(2026, 1, 31, dateSystem) + 0.625, workbookDateSerial(2025, 11, 3, dateSystem)];
  const rows = [["Booked", "Region", "Amount"], [dates[0]!, "East", 10], [dates[1]!, "East", 20]];
  const workbook = await openWorkbook({ id: "calendar", version: 1, revision: 0, name: "Calendar", dateSystem, sheets: [
    { id: "sales", name: "Sales", cells: rows.flatMap((row, index) => row.map((value, column) => ({
      row: index, column, input: { kind: "value", value }
    }))), formats: dates.map((_, index) => ({ row: index + 1, column: 0, format: { numberFormat: "yyyy-mm-dd hh:mm:ss" } })) },
    { id: "report", name: "Report", cells: [] }
  ] });
  try {
    const target = parseWorkbookRange("report", "A1");
    const group = { field: 0, units: ["years", "months"], start: "2026-01-01", end: "2026-01-31" };
    const params = { source: { sheetId: "sales", range: "A1:C3" }, rowFields: [1], columnFields: [0], filters: [],
      values: [{ field: 2, aggregate: "sum" }] };
    await edit(workbook, { name: "setPivotTable", target, params: { ...params, name: "January", dateGroups: [group] } },
      { name: "setPivotTable", target: parseWorkbookRange("report", "A12"), params: { ...params, name: "Days" } });
    const bytes = createXlsx(workbook.snapshot());
    const parts = unzipSync(bytes);
    const cachePaths = Object.keys(parts).filter(path => /^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/u.test(path));
    expect(cachePaths).toHaveLength(2);
    const cache = cachePaths.map(path => strFromU8(parts[path]!)).find(xml => xml.includes("fieldGroup"))!;
    expect(cache).toContain('<d v="2026-01-31T15:00:00"/>');
    expect(cache).toMatch(/<rangePr[^>]+autoStart="0"[^>]+autoEnd="0"/u);
    expect(cache).toContain('databaseField="0"');
    const reopened = openXlsx("January.xlsx", bytes);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]).toMatchObject({
      dateGroups: [group], cache: { dateSystem, dateFields: [0], records: rows.slice(1) }
    });
    expect(reopened.snapshot.sheets[1]!.cells).toContainEqual({ row: 3, column: 2, input: { kind: "value", value: 10 } });
  } finally { await workbook.close(); }
});

it("reopens WPS daily buckets with exact bounds and retains them across refresh", async () => {
  const file = openXlsx("Day groups.xlsx", readFileSync(dailyFixture));
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const table = workbook.pivotTables()[0]!;
    expect(table.dateGroups).toMatchObject([{ field: 0, units: ["days"], end: "2025-03-01T09:15:00" }]);
    expect(workbook.readCell({ sheetId: table.output.sheetId, row: 1, column: 1 }).input).toEqual({ kind: "value", value: 350 });
    await edit(workbook, { name: "setCells", target: parseWorkbookRange(table.source.sheetId, "B2"), params: { value: 15 } },
      { name: "refreshPivotTable", target: table.output, params: { id: table.id } });
    const reopened = openXlsx("Refreshed daily.xlsx", file.write(workbook.snapshot()));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]?.dateGroups).toEqual(table.dateGroups);
    expect(reopened.snapshot.sheets.find(sheet => sheet.name === "Report")?.cells).toEqual(expect.arrayContaining([
      { row: 1, column: 0, input: { kind: "value", value: "2月28日" } },
      { row: 1, column: 1, input: { kind: "value", value: 355 } },
      { row: 5, column: 1, input: { kind: "value", value: 635 } }
    ]));
  } finally { await workbook.close(); }
});

it.each([
  { path: "native-pivot-day-interval.xlsx", units: ["days"], daysPerGroup: 2, column: 1, first: 70, next: 240 },
  { path: "native-pivot-clock-groups.xlsx", units: ["days", "hours", "minutes", "seconds"], column: 4, first: 10, next: 340 }
])("reopens $path with original names, cache membership and totals", async ({ path, units, daysPerGroup, column, first, next }) => {
  const file = openXlsx(path, readFileSync(new URL(`../../../test/fixtures/${path}`, import.meta.url)));
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const table = workbook.pivotTables()[0]!;
    expect(table.dateGroups).toMatchObject([{ units, ...(daysPerGroup && { daysPerGroup }) }]);
    const owner = table.output.sheetId;
    expect(workbook.readCell({ sheetId: owner, row: 1, column }).input).toEqual({ kind: "value", value: first });
    expect(workbook.readCell({ sheetId: owner, row: 2, column }).input).toEqual({ kind: "value", value: next });
    await edit(workbook, { name: "setCells", target: parseWorkbookRange(table.source.sheetId, "B2"), params: { value: 15 } },
      { name: "refreshPivotTable", target: table.output, params: { id: table.id } });
    const saved = file.write(workbook.snapshot());
    const reopened = openXlsx(path, saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]?.dateGroups).toEqual(table.dateGroups);
    const report = reopened.snapshot.sheets.find(sheet => sheet.name === "Report")!;
    expect(report.cells).toEqual(expect.arrayContaining([
      { row: 1, column, input: { kind: "value", value: first + 5 } },
      { row: table.output.endRow, column, input: { kind: "value", value: 635 } }
    ]));
    if (units.includes("seconds")) {
      expect(report.cells).toEqual(expect.arrayContaining([
        { row: 3, column: 3, input: { kind: "value", value: "59秒" } },
        { row: 4, column: 3, input: { kind: "value", value: "59秒" } }
      ]));
      const parts = unzipSync(saved);
      const cachePath = Object.keys(parts).find(part => /^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/u.test(part))!;
      expect(strFromU8(parts[cachePath]!).includes('<d v="2024-03-01T23:59:59"/>')).toBe(true);
    }
  } finally { await workbook.close(); }
});

it("round-trips the whole final day and an exact midnight as distinct bounds", async () => {
  const midnight = workbookDateSerial(2024, 3, 1, "1900");
  const source = { sheetId: "sales", range: "A1:B3" };
  const workbook = await openWorkbook({ id: "bounds", version: 1, revision: 0, name: "Date bounds", sheets: [
    { id: "sales", name: "Sales", cells: [["Booked", "Amount"], [midnight, 10], [midnight + 0.5, 20]]
      .flatMap((values, row) => values.map((value, column) => ({ row, column, input: { kind: "value", value } }))),
    formats: [1, 2].map(row => ({ row, column: 0, format: { numberFormat: "yyyy-mm-dd hh:mm:ss" } })) },
    { id: "report", name: "Report", cells: [] }
  ] });
  try {
    const layout = { source, rowFields: [0], columnFields: [], filters: [], values: [{ field: 1, aggregate: "sum" }] };
    await edit(workbook, { name: "setPivotTable", target: parseWorkbookRange("report", "A1"), params: { ...layout, name: "AllDay",
      dateGroups: [{ field: 0, units: ["months"], end: "2024-03-01" }] } },
    { name: "setPivotTable", target: parseWorkbookRange("report", "A10"), params: { ...layout, name: "Midnight",
      dateGroups: [{ field: 0, units: ["months"], end: "2024-03-01T00:00:00" }] } });
    const reopened = openXlsx("Bounds.xlsx", createXlsx(workbook.snapshot()));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.map(table => table.dateGroups?.[0]?.end)).toEqual(["2024-03-01", "2024-03-01T00:00:00"]);
    expect(reopened.snapshot.sheets[1]!.cells).toEqual(expect.arrayContaining([
      { row: 1, column: 1, input: { kind: "value", value: 30 } },
      { row: 10, column: 1, input: { kind: "value", value: 10 } },
      { row: 11, column: 1, input: { kind: "value", value: 20 } }
    ]));
  } finally { await workbook.close(); }
});

it("retains the exact original when native date groups use members incompatible with the declared grain", () => {
  const parts = unzipSync(readFileSync(producerFixture));
  const path = "xl/pivotCache/pivotCacheDefinition1.xml";
  parts[path] = strToU8(strFromU8(parts[path]!).replace('groupBy="months"', 'groupBy="days"'));
  const bytes = zipSync(parts);
  const file = openXlsx("Days.xlsx", bytes);
  expect(file.restrictions).toContain("未支持的数据透视表、缓存或工作表关系");
  expect(file.snapshot.pivotTables).toBeUndefined();
  expect(file.write(file.snapshot)).toEqual(bytes);
});

it("translates the Values slot between source fields and expanded calendar levels", async () => {
  const file = openXlsx("Grouped dates", readFileSync(producerFixture));
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const table = workbook.pivotTables()[0]!;
    const { sheetId, startRow, startColumn } = table.output;
    const preference = { axis: "row", position: 1 };
    await edit(workbook, { name: "setPivotTable",
      target: { sheetId, startRow, startColumn, endRow: startRow, endColumn: startColumn },
      params: { id: table.id, name: table.name, source: { sheetId: table.source.sheetId, range: "A1:C8" },
        rowFields: [0], columnFields: [], values: [{ field: 2, aggregate: "sum" }, { field: 2, aggregate: "max" }], filters: [], valuesAxis: preference } });
    const saved = file.write(workbook.snapshot());
    const parts = unzipSync(saved);
    const path = Object.keys(parts).find(part => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(part))!;
    expect(strFromU8(parts[path]!)).toContain('dataPosition="3"');
    const reopened = openXlsx("Grouped values", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]).toMatchObject({ valuesAxis: preference, dateGroups: [{ units: ["years", "quarters", "months"] }] });
  } finally { await workbook.close(); }
});

it("reopens WPS-refreshed fixed bounds with period rows before both overflow buckets", async () => {
  const file = openXlsx("January.xlsx", readFileSync(refreshedFixture));
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const table = workbook.pivotTables()[0]!;
    expect(table.dateGroups).toMatchObject([{ field: 0, units: ["months"], start: "2026-01-01", end: "2026-01-31" }]);
    await edit(workbook, { name: "setCells", target: parseWorkbookRange(table.source.sheetId, "B4"),
      params: { cells: [[{ kind: "value", value: 40 }]] } },
    { name: "refreshPivotTable", target: table.output, params: { id: table.id } });
    const reopened = openXlsx("January-refreshed.xlsx", file.write(workbook.snapshot()));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]?.dateGroups).toEqual(table.dateGroups);
    expect(reopened.snapshot.sheets[0]!.cells).toEqual(expect.arrayContaining([
      { row: 1, column: 3, input: { kind: "value", value: "1月" } },
      { row: 1, column: 4, input: { kind: "value", value: 45 } },
      { row: 2, column: 3, input: { kind: "value", value: "<2026/1/1" } },
      { row: 2, column: 4, input: { kind: "value", value: 20 } },
      { row: 4, column: 4, input: { kind: "value", value: 95 } }
    ]));
  } finally { await workbook.close(); }
});

it.each(["1900", "1904"] as const)("reopens native WPS clock groups and refreshes %s without shifting midnight", async dateSystem => {
  const fixture = new URL("../../../test/fixtures/native-pivot-time-" + dateSystem + ".xlsx", import.meta.url);
  const file = openXlsx("Native time.xlsx", readFileSync(fixture));
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const table = workbook.pivotTables()[0]!;
    const group = { field: 0, units: ["hours", "minutes"], start: "00:00:00" };
    expect(table).toMatchObject({ rowFields: [0], cache: { timeFields: [0] }, dateGroups: [group] });
    expect(table.cache.dateFields).toBeUndefined();
    expect(table.cache.records.map(row => row[0])).toEqual([0, 1, 899, 900, 33300, 35999, 43200, 86399].map(seconds => seconds / 86400));
    const at = (row: number, column: number) => workbook.readCell({ sheetId: table.output.sheetId, row, column }).input;
    expect(at(1, 2)).toEqual({ kind: "value", value: 3 });
    expect(at(8, 2)).toEqual({ kind: "value", value: 255 });
    await edit(workbook, { name: "setCells", target: parseWorkbookRange(table.source.sheetId, "B2"), params: { value: 11 } },
      { name: "refreshPivotTable", target: table.output, params: { id: table.id } });
    expect(at(1, 2)).toEqual({ kind: "value", value: 13 });
    expect(at(8, 2)).toEqual({ kind: "value", value: 265 });
    const bytes = file.write(workbook.snapshot());
    const saved = openXlsx("Refreshed time.xlsx", bytes);
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.pivotTables?.[0]).toMatchObject({ cache: { timeFields: [0] }, dateGroups: [group] });
    const parts = unzipSync(bytes);
    const path = Object.keys(parts).find(part => /^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/u.test(part))!;
    const cache = strFromU8(parts[path]!);
    const epoch = dateSystem === "1900" ? "1899-12-30" : "1904-01-01";
    expect(cache).toContain('<d v="' + epoch + 'T00:00:00"/>');
    expect(cache).toContain('endDate="' + epoch + 'T23:59:59"');
    expect(cache).toContain('groupBy="hours"');
  } finally { await workbook.close(); }
});

it("distinguishes 1904 origin-day dates, clock times and elapsed hours at the same serials", async () => {
  const rows = [["Booked", "Time", "Elapsed", "Weight"], [0, 0, 0, 1], [0.5, 0.5, 0.5, 2]];
  const workbook = await openWorkbook({ id: "origin-day", version: 1, revision: 0, name: "Origin day", dateSystem: "1904", sheets: [
    { id: "source", name: "Source", cells: rows.flatMap((row, index) => row.map((value, column) => ({
      row: index, column, input: { kind: "value", value }
    }))), formats: [1, 2].flatMap(row => ["yyyy-mm-dd hh:mm:ss", "hh:mm:ss", "[h]:mm:ss"].map((numberFormat, column) => ({
      row, column, format: { numberFormat }
    }))) },
    { id: "report", name: "Report", cells: [] }
  ] });
  try {
    const dateGroups = [{ field: 0, units: ["days", "hours"] }, { field: 1, units: ["hours"], end: "00:00:00" }];
    await edit(workbook, { name: "setPivotTable", target: parseWorkbookRange("report", "A1"), params: { name: "Origin",
      source: { sheetId: "source", range: "A1:D3" }, rowFields: [0, 2], columnFields: [1], filters: [], dateGroups,
      numberGroups: [{ field: 2, interval: 0.25 }], values: [{ field: 3, aggregate: "sum" }] } });
    await edit(workbook, { name: "setCellFormat", target: parseWorkbookRange("source", "B2:B3"), params: { numberFormat: "General" } });
    const reopened = openXlsx("Origin day", createXlsx(workbook.snapshot()));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]).toMatchObject({
      cache: { dateFields: [0], timeFields: [1], dateSystem: "1904", records: rows.slice(1) },
      dateGroups, numberGroups: [{ field: 2, interval: 0.25 }]
    });
  } finally { await workbook.close(); }
});

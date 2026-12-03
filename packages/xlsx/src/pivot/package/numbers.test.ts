import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, workbookDateSerial, type WorkbookCommandCall, type WorkbookSession } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const automaticFixture = new URL("../../../test/fixtures/native-pivot-number-groups.xlsx", import.meta.url);
const fixedFixture = new URL("../../../test/fixtures/native-pivot-number-bounds.xlsx", import.meta.url);

/** @param workbook - Current workbook. @param commands - Edits from one revision. @returns Published changes. */
function edit(workbook: WorkbookSession, ...commands: WorkbookCommandCall[]) {
  const baseRevision = workbook.revision;
  return workbook.commit(workbook.prepare({ baseRevision, operationId: "numeric-pivot-" + baseRevision, commands }).id);
}

/** @param workbook - Current workbook. @param name - PivotTable name. @returns Its visible groups and sum through the grand total. */
function result(workbook: WorkbookSession, name: string) {
  const { sheetId, startRow, startColumn, endRow } = workbook.pivotTables().find(table => table.name === name)!.output;
  return Array.from({ length: endRow - startRow }, (_, index) => [startColumn, startColumn + 1].map(column => {
    const input = workbook.readCell({ sheetId, row: startRow + index + 1, column }).input;
    return input?.kind === "value" ? input.value : undefined;
  }));
}

it("uses each WPS report's active group from a shared cache and retains exact integer and decimal members", async () => {
  const file = openXlsx("Bounded intervals.xlsx", readFileSync(fixedFixture));
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const decimal = workbook.pivotTables().find(table => table.name === "DecimalBands");
    const integer = workbook.pivotTables().find(table => table.name === "IntegerBands");
    expect(decimal).toMatchObject({ name: "DecimalBands", rowFields: [0],
      numberGroups: [{ field: 0, interval: 1, start: -2, end: 2 }] });
    expect(integer).toMatchObject({ name: "IntegerBands", rowFields: [2],
      numberGroups: [{ field: 2, interval: 2, start: -2, end: 4 }] });
    expect(result(workbook, "DecimalBands")).toEqual([
      ["<-2", 1], ["-2--1", 2], ["-1-0", 12], ["0-1", 48], ["1-2", 448], [">2", 1536], ["总计", 2047]
    ]);
    expect(result(workbook, "IntegerBands")).toEqual([
      ["<-2", 1], ["-2--1", 6], ["0-1", 24], ["2-4", 224], [">4", 1792], ["总计", 2047]
    ]);
  } finally { await workbook.close(); }
});

it("recalculates automatic bounds on refresh and writes native intervals without changing the shared source values", async () => {
  const file = openXlsx("Automatic intervals.xlsx", readFileSync(automaticFixture));
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const table = workbook.pivotTables().find(pivot => pivot.name === "DecimalBands")!;
    expect(table.numberGroups).toMatchObject([{ field: 0, interval: 0.5, labels: { start: -3, end: 3 } }]);
    expect(table.numberGroups?.[0]?.end).toBeUndefined();
    expect(result(workbook, "DecimalBands").at(-2)).toEqual(["2.5-3", 1536]);
    await edit(workbook, { name: "setCells", target: parseWorkbookRange(table.source.sheetId, "A12"), params: { value: 4 } },
      { name: "refreshPivotTable", target: table.output, params: { id: table.id } });
    expect(result(workbook, "DecimalBands").slice(-3).map(row => row[1])).toEqual([512, 1024, 2047]);
    const bytes = file.write(workbook.snapshot());
    const reopened = openXlsx("Refreshed.xlsx", bytes);
    expect(reopened.restrictions).toEqual([]);
    const decimal = reopened.snapshot.pivotTables?.find(pivot => pivot.name === "DecimalBands");
    const integer = reopened.snapshot.pivotTables?.find(pivot => pivot.name === "IntegerBands");
    expect(decimal?.numberGroups).toMatchObject([{ field: 0, interval: 0.5, labels: { start: -3, end: 4 } }]);
    expect(decimal?.numberGroups?.[0]?.end).toBeUndefined();
    expect(decimal?.cache.records.at(-1)).toEqual([4, 1024, 7]);
    expect(integer?.cache.records.at(-1)).toEqual([3, 1024, 7]);
    expect(integer?.numberGroups).toMatchObject([{ field: 2, interval: 2, start: -2, end: 4 }]);
    expect(reopened.snapshot.sheets[0]!.cells).toEqual(expect.arrayContaining([
      { row: 11, column: 5, input: { kind: "value", value: 1024 } },
      { row: 12, column: 5, input: { kind: "value", value: 2047 } },
      { row: 6, column: 10, input: { kind: "value", value: 2047 } }
    ]));
  } finally { await workbook.close(); }
});

it("writes numeric column groups beside expanded dates and sums the raw values of the grouped field", async () => {
  const day = workbookDateSerial(2026, 11, 3, "1900");
  const rows = [["Date", "Score"], [day, -2], [day, 0], [day + 31, 1], [day + 31, 2]];
  const workbook = await openWorkbook({ id: "groups", version: 1, revision: 0, name: "Calendar and intervals", sheets: [
    { id: "sales", name: "Sales", cells: rows.flatMap((row, index) => row.map((value, column) => ({
      row: index, column, input: { kind: "value", value }
    }))), formats: rows.slice(1).map((_, index) => ({
      row: index + 1, column: 0, format: { numberFormat: "yyyy-mm-dd" }
    })) },
    { id: "report", name: "Report", cells: [] }
  ] });
  try {
    const group = { field: 1, interval: 1.5, start: -2, end: 2 };
    await edit(workbook, { name: "setPivotTable", target: parseWorkbookRange("report", "A1"), params: {
      name: "MixedGroups", source: { sheetId: "sales", range: "A1:B5" }, rowFields: [0], columnFields: [1],
      dateGroups: [{ field: 0, units: ["years", "months"] }], numberGroups: [group], filters: [],
      values: [{ field: 1, aggregate: "sum" }]
    } });
    const bytes = createXlsx(workbook.snapshot());
    const parts = unzipSync(bytes);
    const cache = strFromU8(parts["xl/pivotCache/pivotCacheDefinition1.xml"]!);
    expect(cache).toMatch(/<rangePr[^>]+groupBy="range"[^>]+startNum="-2"[^>]+endNum="2"[^>]+groupInterval="1\.5"/u);
    expect(cache).toContain("<n v=\"-2\"/>");
    const reopened = openXlsx("Mixed groups.xlsx", bytes);
    expect(reopened.restrictions).toEqual([]);
    const table = reopened.snapshot.pivotTables?.[0];
    expect(table).toMatchObject({ rowFields: [0], columnFields: [1], dateGroups: [{ field: 0, units: ["years", "months"] }],
      numberGroups: [group], cache: { records: rows.slice(1) } });
    expect(reopened.snapshot.sheets[1]!.cells).toContainEqual({
      row: table!.output.endRow, column: table!.output.endColumn, input: { kind: "value", value: 1 }
    });
  } finally { await workbook.close(); }
});

it("preserves the original XLSX when its native numeric interval cannot describe the group items", () => {
  const parts = unzipSync(readFileSync(automaticFixture));
  const path = "xl/pivotCache/pivotCacheDefinition1.xml";
  const cache = strFromU8(parts[path]!);
  expect(cache).toContain('groupInterval="0.5"');
  parts[path] = strToU8(cache.replace('groupInterval="0.5"', 'groupInterval="0"'));
  const bytes = zipSync(parts);
  const file = openXlsx("Invalid interval.xlsx", bytes);
  expect(file.restrictions).toContain("未支持的数据透视表、缓存或工作表关系");
  expect(file.snapshot.pivotTables).toBeUndefined();
  expect(file.write(file.snapshot)).toEqual(bytes);
});

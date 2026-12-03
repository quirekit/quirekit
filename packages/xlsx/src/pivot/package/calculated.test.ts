import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { formatWorkbookRange, openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../../index";

it("opens the WPS Web calculated field cache and retains dependent formulas after renaming and refreshing", async () => {
  const bytes = readFileSync(new URL("../../../test/fixtures/native-pivot-calculated-fields.xlsx", import.meta.url));
  const file = openXlsx("Calculated fields from WPS Web", bytes);
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const pivot = workbook.pivotTables()[0]!;
    const sheetId = pivot.output.sheetId;
    const sourceSheet = pivot.source.sheetId;
    const grand = { sheetId, row: 12, column: 21 };
    expect(workbook.readCell(grand).result).toEqual({ status: "value", value: 44100 });
    expect(workbook.readCell({ ...grand, column: 22 }).result).toEqual({ status: "value", value: 44110 });
    expect(pivot.cache.fields).toHaveLength(5);
    expect(pivot.calculatedFields?.map(({ formula }) => formula)).toEqual(["=金额*金额", "=IF(金额=0,0,金额平方+10)"]);
    const source = workbook.readCell({ sheetId: sourceSheet, row: 1, column: 13 }).result;
    if (source.status !== "value" || typeof source.value !== "number") throw new Error("Missing WPS sample amount");
    await workbook.commit(workbook.prepare({ operationId: "refresh-calculated", baseRevision: workbook.revision, commands: [
      { name: "setCells", target: parseWorkbookRange(sourceSheet, "N1"), params: { value: "净 金额" } },
      { name: "setCells", target: parseWorkbookRange(sourceSheet, "N2"), params: { value: source.value + 10 } },
      { name: "refreshPivotTable", target: parseWorkbookRange(sheetId, "A3"), params: { id: pivot.id } }
    ] }).id);
    const saved = openXlsx("Refreshed calculated fields", file.write(workbook.snapshot()));
    expect(saved.restrictions).toEqual([]);
    const recalculated = saved.snapshot.pivotTables?.[0];
    expect(recalculated?.calculatedFields?.map(({ formula }) => formula)).toEqual([
      "='净 金额'*'净 金额'", "=IF('净 金额'=0,0,金额平方+10)"
    ]);
    expect(workbook.readCell(grand).result).toEqual({ status: "value", value: 48400 });
    expect(workbook.readCell({ ...grand, column: 22 }).result).toEqual({ status: "value", value: 48410 });
    await workbook.undo("undo-calculated-refresh");
    expect(workbook.readCell(grand).result).toEqual({ status: "value", value: 44100 });
    expect(workbook.pivotTables()[0]!.calculatedFields).toEqual(pivot.calculatedFields);
  } finally { await workbook.close(); }
});

it("opens WPS for Mac's extra Values heading after native calculation and preserves it during formula edits", async () => {
  const bytes = readFileSync(new URL("../../../test/fixtures/wps-refreshed-pivot-calculated-fields.xlsx", import.meta.url));
  const file = openXlsx("WPS worksheet with a Values heading", bytes);
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const pivot = workbook.pivotTables()[0]!;
    expect(formatWorkbookRange(pivot.output)).toBe("A1:D5");
    const sheetId = pivot.output.sheetId;
    const grand = { sheetId, row: 4, column: 3 };
    expect(workbook.readCell(grand).result).toEqual({ status: "value", value: expect.closeTo(1960000 / 1200, 8) });
    expect(pivot.calculatedFields).toEqual([{ name: "应收合计 平方", formula: "=应收金额^2" },
      { name: "应收倍率", formula: "='应收合计 平方'/已收金额" }]);
    await workbook.commit(workbook.prepare({ operationId: "edit-values-heading", baseRevision: workbook.revision, commands: [
      { name: "setPivotTable", target: parseWorkbookRange(sheetId, "A1"), params: {
        id: pivot.id, name: pivot.name, source: { sheetId: pivot.source.sheetId, range: formatWorkbookRange(pivot.source) },
        rowFields: pivot.rowFields, columnFields: pivot.columnFields, filters: pivot.filters, values: pivot.values,
        calculatedFields: pivot.calculatedFields!.map(({ name, formula }, index) => ({ name, formula: index ? formula + "+10" : formula }))
      } }
    ] }).id);
    expect(workbook.readCell({ sheetId, row: 0, column: 1 }).result).toEqual({ status: "value", value: "值" });
    expect(workbook.readCell(grand).result).toEqual({ status: "value", value: 1960000 / 1200 + 10 });
    const reopened = openXlsx("Saved with Values heading", file.write(workbook.snapshot()));
    expect(reopened.restrictions).toEqual([]);
    expect(formatWorkbookRange(reopened.snapshot.pivotTables![0]!.output)).toBe("A1:D5");
  } finally { await workbook.close(); }
});

it("writes calculated fields before synthetic groups and preserves an unsupported native formula without conversion", async () => {
  const records = [["Region", "Sales", "Cost"], ["East", 50, 0], ["West", 40, 20], ["Other", 50, 0]];
  const snapshot: WorkbookSnapshot = { version: 1, id: "calc-groups", name: "Calc Groups", revision: 0, sheets: [
    { id: "data", name: "Data", cells: records.flatMap((record, row) =>
      record.map((value, column) => ({ row, column, input: { kind: "value", value } }))) },
    { id: "report", name: "Report", cells: [] }
  ] };
  const workbook = await openWorkbook(snapshot);
  try {
    await workbook.commit(workbook.prepare({ operationId: "calc-groups", baseRevision: workbook.revision, commands: [
      { name: "setPivotTable", target: parseWorkbookRange("report", "A1"), params: {
        name: "Margin", source: { sheetId: "data", range: "A1:C4" }, rowFields: [0], columnFields: [], filters: [],
        calculatedFields: [{ name: "倍率", formula: "=Sales/Cost" }],
        values: [{ field: 3, aggregate: "sum" }],
        memberGroups: [{ field: 0, groups: [{ name: "Markets", members: ["East", "West"] }] }]
      } }
    ] }).id);
    const bytes = createXlsx(workbook.snapshot());
    const parts = unzipSync(bytes);
    const definition = Object.keys(parts).find(path => /^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/u.test(path))!;
    const recordsPath = Object.keys(parts).find(path => /^xl\/pivotCache\/pivotCacheRecords\d+\.xml$/u.test(path))!;
    const native = strFromU8(parts[definition]!);
    expect(native).toMatch(/<cacheField name="倍率" numFmtId="0" formula="Sales\/Cost" databaseField="0"\/>/u);
    expect(native).toContain('<fieldGroup par="4"');
    expect(strFromU8(parts[recordsPath]!)).toMatch(/<r>(?:<x v="\d+"\/>){3}<\/r>/u);
    const restored = openXlsx("Grouped calculated field", bytes);
    expect(restored.restrictions).toEqual([]);
    expect(restored.snapshot.pivotTables?.[0]).toMatchObject({ calculatedFields: [{ name: "倍率", formula: "=Sales/Cost" }],
      values: [{ field: 3 }], memberGroups: [{ field: 0 }] });
    expect(restored.snapshot.sheets[1]?.cells.some(({ input }) => input?.kind === "error" && input.code === "#DIV/0!")).toBe(true);
    parts[definition] = strToU8(native.replace("Sales/Cost", "INDIRECT(&quot;A1&quot;)"));
    expect(openXlsx("Unsupported calculated field", zipSync(parts)).restrictions).toContain("未支持的数据透视表、缓存或工作表关系");
  } finally { await workbook.close(); }
});

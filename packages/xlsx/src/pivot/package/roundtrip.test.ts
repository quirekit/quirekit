import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookPivotValuesAxis, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { describe, expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const data = [
  ["地区", "状态", "金额", "渠道"],
  ["华南", "未结", 500, "直营"],
  ["华东", "结清", 170, "代理"],
  ["华南", "结清", 400, "直营"],
  ["华东", "未结", 300, "直营"],
  ["华东", "未结", 100, "直营"]
];
const seed: WorkbookSnapshot = { id: "ledger", version: 1, revision: 0, name: "回款表", dateSystem: "1900", sheets: [
  { id: "orders", name: "订单", cells: data.flatMap((record, row) => record.map((value, column) => ({ row, column, input: { kind: "value", value } }))) },
  { id: "report", name: "报表", cells: [] }
] };

/** @param workbook - Current workbook. @param commands - Requested changes. @returns The committed receipt. */
function edit(workbook: WorkbookSession, ...commands: WorkbookCommandCall[]) {
  const baseRevision = workbook.revision;
  return workbook.commit(workbook.prepare({ baseRevision, operationId: "pivot-" + baseRevision, commands }).id);
}

/** @param valuesAxis - Optional placement preference. @returns An authored native PivotTable and standard XLSX bytes. */
async function fixture(valuesAxis?: WorkbookPivotValuesAxis): Promise<Uint8Array> {
  const workbook = await openWorkbook(seed);
  try {
    await edit(workbook, { name: "setPivotTable", target: parseWorkbookRange("report", "B3"),
      params: { name: "回款透视表", source: { sheetId: "orders", range: "A1:D6" }, rowFields: [0], columnFields: [1],
        filters: [{ field: 3, equals: "直营" }], values: [{ field: 2, aggregate: "sum" }, { field: 2, aggregate: "countNumbers" }],
        ...(valuesAxis && { valuesAxis }) } });
    return createXlsx(workbook.snapshot());
  } finally { await workbook.close(); }
}

describe("editable native PivotTable parts", () => {
  it("restores the hidden members of an unplaced source field from a native definition", async () => {
    const workbook = await openWorkbook(seed);
    try {
      const target = parseWorkbookRange("report", "B3");
      await edit(workbook, { name: "setPivotTable", target, params: { name: "渠道汇总",
        source: { sheetId: "orders", range: "A1:D6" }, rowFields: [0], columnFields: [], values: [{ field: 2, aggregate: "sum" }], filters: [] } });
      const { id } = workbook.pivotTables()[0]!;
      const filter = { kind: "members", mode: "include", items: ["直营"] };
      await edit(workbook, { name: "setPivotFieldSettings", target, params: { id, field: 3, filter } });
      const bytes = createXlsx(workbook.snapshot());
      const parts = unzipSync(bytes);
      const definition = Object.keys(parts).find(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))!;
      const xml = strFromU8(parts[definition]!);
      expect(xml).toMatch(/<pivotField[^>]*hideNewItems="1"[^>]*><items count="2"><item x="0"\/><item x="1" h="1"\/><\/items><\/pivotField>/u);
      expect(xml).not.toContain("<pageFields");

      // WPS stores the same manual filter with a trailing default item and no explicit hide-new setting.
      parts[definition] = strToU8(xml.replace(' hideNewItems="1"', "").replace(
        '<items count="2"><item x="0"/><item x="1" h="1"/></items>',
        '<items count="3"><item x="0"/><item x="1" h="1"/><item t="default"/></items>'));
      for (const input of [bytes, zipSync(parts)]) {
        const file = openXlsx("渠道汇总", input);
        expect(file.restrictions).toEqual([]);
        expect(file.snapshot.pivotTables?.[0]?.fieldSettings).toEqual([{ field: 3, filter }]);
        expect(file.snapshot.pivotTables?.[0]?.filters).toEqual([]);
        expect(file.snapshot.sheets[1]?.cells).toContainEqual({ row: 5, column: 2, input: { kind: "value", value: 1300 } });
      }
    } finally { await workbook.close(); }
  });

  it("reopens a local region with ordered axes, typed cache, measures, filters and materialized results", async () => {
    const bytes = await fixture();
    const parts = unzipSync(bytes);
    const definition = Object.keys(parts).find(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))!;
    expect(strFromU8(parts[definition]!)).toContain('subtotal="countNums"');
    expect(strFromU8(parts["xl/worksheets/_rels/sheet2.xml.rels"]!)).toContain("/pivotTable");
    const file = openXlsx("回款", bytes);
    expect(file.restrictions).toEqual([]);
    const report = file.snapshot.sheets[1]!;
    const table = file.snapshot.pivotTables?.[0];
    expect(table).toMatchObject({ name: "回款透视表", source: parseWorkbookRange(file.snapshot.sheets[0]!.id, "A1:D6"),
      output: parseWorkbookRange(report.id, "B3:H10"), cache: { fields: data[0], records: data.slice(1) },
      rowFields: [0], columnFields: [1], filters: [{ field: 3, equals: "直营" }],
      values: [{ field: 2, aggregate: "sum" }, { field: 2, aggregate: "countNumbers" }] });
    expect(report.cells).toContainEqual({ row: 9, column: 6, input: { kind: "value", value: 1300 } });
    expect(file.write(file.snapshot)).toEqual(bytes);
  });

  it("writes the prefix and measure ordinal for each native subtotal column and reopens the result", async () => {
    const workbook = await openWorkbook(seed);
    try {
      await edit(workbook, { name: "setPivotTable", target: parseWorkbookRange("report", "A1"),
        params: { name: "渠道小计", source: { sheetId: "orders", range: "A1:D6" }, rowFields: [0], columnFields: [3, 1],
          filters: [], values: [{ field: 2, aggregate: "sum" }, { field: 2, aggregate: "stdevp" }],
          subtotals: [{ field: 3, aggregate: "average" }] } });
      const bytes = createXlsx(workbook.snapshot());
      const parts = unzipSync(bytes);
      const definition = Object.keys(parts).find(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))!;
      const xml = strFromU8(parts[definition]!);
      expect(xml).toMatch(/<pivotField axis="axisCol"[^>]+outline="0"/u);
      expect(xml).toContain('avgSubtotal="1"');
      expect(xml).toContain('<item t="avg"/>');
      expect(xml).toContain('<i t="avg" i="1"><x v="0"/></i>');
      expect(xml).toContain('subtotal="stdDevp"');
      const file = openXlsx("渠道小计", bytes);
      expect(file.restrictions).toEqual([]);
      expect(file.snapshot.pivotTables?.[0]).toMatchObject({
        subtotals: [{ field: 3, aggregate: "average" }], values: [{ field: 2, aggregate: "sum" }, { field: 2, aggregate: "stdevp" }]
      });
      expect(file.snapshot.sheets[1]!.cells).toEqual(expect.arrayContaining(
        [5, 6].map(column => ({ row: 4, column, input: { kind: "value", value: 450 } }))
      ));
    } finally { await workbook.close(); }
  });

  it.each([
    { axis: "row", position: 0, tag: "rowFields", members: [-2, 0], cell: { row: 10, column: 5 } },
    { axis: "row", position: 1, tag: "rowFields", members: [0, -2], cell: { row: 10, column: 5 } },
    { axis: "column", position: 0, tag: "colFields", members: [-2, 1], cell: { row: 9, column: 6 } }
  ] as const)("writes and reopens native Values placement $axis/$position", async ({ axis, position, tag, members, cell }) => {
    const valuesAxis = { axis, position };
    const parts = unzipSync(await fixture(valuesAxis));
    const path = Object.keys(parts).find(part => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(part))!;
    const xml = strFromU8(parts[path]!);
    expect(xml).toContain(`<${tag} count="2">${members.map(field => `<field x="${field}"/>`).join("")}</${tag}>`);
    expect(xml).toContain(`dataPosition="${position}"`);
    if (axis === "row") expect(xml).toContain('dataOnRows="1"');

    // Spreadsheet producers may rely on the ordinal carried by the marker and the final total block.
    const normalized = (position === 0 ? xml.replace(' dataPosition="0"', "") : xml).replaceAll('<i t="grand" i="1">', '<i t="grand">');
    parts[path] = strToU8(normalized);
    const reopened = openXlsx("回款指标", zipSync(parts));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]).toMatchObject({ valuesAxis, rowFields: [0], columnFields: [1],
      values: [{ field: 2, aggregate: "sum" }, { field: 2, aggregate: "countNumbers" }] });
    expect(reopened.snapshot.sheets[1]?.cells).toContainEqual({ ...cell, input: { kind: "value", value: 1300 } });

    const mismatched = normalized.replace('x="-2"', 'x="127"');
    parts[path] = strToU8(mismatched);
    const original = zipSync(parts);
    const protectedFile = openXlsx("值字段位置冲突", original);
    expect(protectedFile.snapshot.pivotTables).toBeUndefined();
    expect(protectedFile.write(protectedFile.snapshot)).toEqual(original);
  });

  it("refreshes the measure-first rows of a WPS export with repeated prefixes", async () => {
    const path = new URL("../../../test/fixtures/native-pivot-values-rows.xlsx", import.meta.url);
    const file = openXlsx("WPS values rows", readFileSync(path));
    expect(file.restrictions).toEqual([]);
    const workbook = await openWorkbook(file.snapshot);
    try {
      const table = workbook.pivotTables()[0]!;
      const valuesAxis = { axis: "row", position: 0 };
      expect(table).toMatchObject({ valuesAxis, rowFields: [0], values: [{ field: 2, aggregate: "sum" }, { field: 1, aggregate: "sum" }] });
      await edit(workbook, { name: "setCells", target: parseWorkbookRange(table.source.sheetId, "C2"),
        params: { cells: [[{ kind: "value", value: 260 }]] } },
      { name: "refreshPivotTable", target: table.output, params: { id: table.id } });
      const reopened = openXlsx("WPS values refreshed", file.write(workbook.snapshot()));
      expect(reopened.restrictions).toEqual([]);
      expect(reopened.snapshot.pivotTables?.[0]?.valuesAxis).toEqual(valuesAxis);
      expect(reopened.snapshot.sheets[1]?.cells).toEqual(expect.arrayContaining([
        { row: 9, column: 2, input: { kind: "value", value: 510 } },
        { row: 10, column: 2, input: { kind: "value", value: 250 } }
      ]));
    } finally { await workbook.close(); }
  });

  it("saves a native drill-through table and keeps the disabled detail option in the original pivot", async () => {
    const file = openXlsx("明细", await fixture());
    const workbook = await openWorkbook(file.snapshot);
    try {
      const [table] = workbook.pivotTables();
      const target = parseWorkbookRange(table!.output.sheetId, "C8");
      await edit(workbook, { name: "showPivotDetails", target, params: { id: table!.id, name: "华南未结" } });
      const [detail] = workbook.snapshot().structuredTables ?? [];
      expect(detail?.range).toMatchObject({ startRow: 0, endRow: 1, startColumn: 0, endColumn: 3 });
      await edit(workbook, { name: "setPivotTable", target: parseWorkbookRange(table!.output.sheetId, "B3"), params: {
        id: table!.id, name: table!.name, source: { sheetId: table!.source.sheetId, range: "A1:D6" },
        rowFields: table!.rowFields, columnFields: table!.columnFields, values: table!.values, filters: table!.filters, showDetails: false
      } });
      const serialized = file.write(workbook.snapshot());
      const parts = unzipSync(serialized);
      const pivot = Object.keys(parts).find(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))!;
      expect(strFromU8(parts[pivot]!)).toContain('enableDrill="0"');
      const reopened = openXlsx("华南未结", serialized);
      expect(reopened.restrictions).toEqual([]);
      expect(reopened.snapshot.pivotTables?.[0]?.showDetails).toBe(false);
      const detailSheet = reopened.snapshot.sheets.find(sheet => sheet.name === "华南未结")!;
      expect(reopened.snapshot.structuredTables?.[0]).toMatchObject({ range: parseWorkbookRange(detailSheet.id, "A1:D2"), showFilter: true });
      expect(detailSheet.cells).toContainEqual({ row: 1, column: 2, input: { kind: "value", value: 500 } });
    } finally { await workbook.close(); }
  });

  it("removes the owned graph after deleting the result and preserves the source sheet", async () => {
    const bytes = await fixture();
    const file = openXlsx("回款", bytes);
    const workbook = await openWorkbook(file.snapshot);
    try {
      const pivot = workbook.pivotTables()[0]!;
      await edit(workbook, { name: "deletePivotTable", target: pivot.output, params: { id: pivot.id } });
      const saved = file.write(workbook.snapshot());
      const parts = unzipSync(saved);
      expect(Object.keys(parts).filter(path => /pivot/iu.test(path))).toEqual([]);
      expect(parts["xl/worksheets/sheet1.xml"]).toEqual(unzipSync(bytes)["xl/worksheets/sheet1.xml"]);
      expect(openXlsx("回款", saved).snapshot.pivotTables).toBeUndefined();
    } finally { await workbook.close(); }
  });

  it("opens producer-normalized value positions without discarding the calculation version signature", async () => {
    const parts = unzipSync(await fixture());
    const path = Object.keys(parts).find(part => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(part))!;
    parts[path] = strToU8(strFromU8(parts[path]!).replace('cacheId="1"', 'cacheId="1" dataPosition="1"')
      .replace('axis="axisPage"', 'axis="axisPage" multipleItemSelectionAllowed="1"'));
    const workbookPath = "xl/workbook.xml";
    const extension = '<extLst><ext uri="{B58B0392-4F1F-4190-BB64-5DF3571DCE5F}">'
      + '<calcFeatures xmlns="http://schemas.microsoft.com/office/spreadsheetml/2018/calcfeatures"><feature name="microsoft.com:Single"/></calcFeatures></ext></extLst>';
    parts[workbookPath] = strToU8(strFromU8(parts[workbookPath]!).replace("</workbook>", extension + "</workbook>"));
    const file = openXlsx("回款", zipSync(parts));
    expect(file.restrictions).toEqual([]);
    const workbook = await openWorkbook(file.snapshot);
    try {
      const pivot = workbook.pivotTables()[0]!;
      await edit(workbook, { name: "setCells", target: parseWorkbookRange(pivot.source.sheetId, "C2"), params: { cells: [[{ kind: "value", value: 600 }]] } },
        { name: "refreshPivotTable", target: pivot.output, params: { id: pivot.id } });
      const bytes = file.write(workbook.snapshot());
      expect(strFromU8(unzipSync(bytes)[workbookPath]!)).toContain(extension);
      const reopened = openXlsx("回款", bytes);
      expect(reopened.restrictions).toEqual([]);
      expect(reopened.snapshot.sheets[1]!.cells).toContainEqual({ row: 9, column: 6, input: { kind: "value", value: 1400 } });
    } finally { await workbook.close(); }
  });

  it("preserves the exact original when the table contains an unknown extension", async () => {
    const parts = unzipSync(await fixture());
    const definition = Object.keys(parts).find(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))!;
    parts[definition] = strToU8(strFromU8(parts[definition]!).replace("</pivotTableDefinition>", '<extLst><ext uri="special"/></extLst></pivotTableDefinition>'));
    const bytes = zipSync(parts);
    const file = openXlsx("回款", bytes);
    expect(file.restrictions).toContain("未支持的数据透视表、缓存或工作表关系");
    expect(file.snapshot.pivotTables).toBeUndefined();
    expect(file.write(file.snapshot)).toEqual(bytes);
  });
});

it("keeps a named group collapsed before a synthetic Values field in native XLSX", async () => {
  const workbook = await openWorkbook(seed);
  const target = parseWorkbookRange("report", "B3");
  try {
    await edit(workbook, { name: "setPivotTable", target, params: {
      name: "分组汇总", source: { sheetId: "orders", range: "A1:D6" }, rowFields: [0], columnFields: [],
      values: [{ field: 2, aggregate: "sum" }, { field: 2, aggregate: "countNumbers" }], filters: [],
      valuesAxis: { axis: "row", position: 1 },
      memberGroups: [{ field: 0, groups: [{ name: "区组合", members: ["华东", "华南"] }] }]
    } });
    const id = workbook.pivotTables()[0]!.id;
    await edit(workbook, { name: "setPivotItemExpanded", target, params: { id, field: 0, level: "members", item: "区组合", expanded: false } });
    const table = workbook.pivotTables()[0]!;
    expect(table.output).toEqual(parseWorkbookRange("report", "B3:E7"));
    const written = createXlsx(workbook.snapshot());
    const saved = openXlsx("保存的分组", written);
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.pivotTables?.[0]).toMatchObject({
      collapsedItems: [{ field: 0, level: "members", items: ["区组合"] }],
      valuesAxis: { axis: "row", position: 1 }
    });
    const reopened = await openWorkbook(saved.snapshot, { appearance: saved.appearance });
    try {
      const { output: { sheetId }, id: pivotId } = reopened.pivotTables()[0]!;
      expect(reopened.readCell({ sheetId, row: 3, column: 4 }).result).toMatchObject({ value: 1470 });
      expect(reopened.readCell({ sheetId, row: 4, column: 4 }).result).toMatchObject({ value: 5 });
      await edit(reopened, { name: "setPivotItemExpanded", target: parseWorkbookRange(sheetId, "B3"),
        params: { id: pivotId, field: 0, level: "members", expanded: true } });
      expect(reopened.pivotTables()[0]?.collapsedItems).toBeUndefined();
    } finally { await reopened.close(); }
  } finally { await workbook.close(); }
});

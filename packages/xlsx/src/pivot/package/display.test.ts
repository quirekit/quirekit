import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookPivotDisplay, type WorkbookSnapshot } from "@quirekit/workbook";
import { describe, expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const source = [
  ["Region", "City", "Quarter", "Sales"],
  ["East", "Alpha", "Q1", 40], ["East", "Beta", "Q1", 10], ["East", "Alpha", "Q2", 30],
  ["West", "Gamma", "Q1", 20], ["West", "Gamma", "Q2", -30]
];
const snapshot: WorkbookSnapshot = { version: 1, id: "value-display", name: "Value display", revision: 0, sheets: [
  { id: "data", name: "Data", cells: source.flatMap((record, row) =>
    record.map((value, column) => ({ row, column, input: { kind: "value", value } }))) },
  { id: "report", name: "Summary", cells: [] }
] };
const modes: readonly (WorkbookPivotDisplay | undefined)[] = [
  undefined, { mode: "percentOfCol" }, { mode: "percentOfRow" }, { mode: "percentOfTotal" }, { mode: "percentOfParentRow" },
  { mode: "percentOfParentCol" }, { mode: "percentOfParent", baseField: 0 }, { mode: "index" }
];

/** @returns XLSX with every calculation applied to an independent measure of the same field. */
async function writeValues(): Promise<Uint8Array> {
  const workbook = await openWorkbook(snapshot);
  try {
    await workbook.commit(workbook.prepare({ operationId: "values-as", baseRevision: workbook.revision, commands: [
      { name: "setPivotTable", target: parseWorkbookRange("report", "A1"),
        params: { name: "Values", source: { sheetId: "data", range: "A1:D6" }, rowFields: [0, 1], columnFields: [2], filters: [],
          values: modes.map(display => ({ field: 3, aggregate: "sum", ...(display && { display }) })),
          valuesAxis: { axis: "row", position: 2 } } }
    ] }).id);
    return createXlsx(workbook.snapshot());
  } finally { await workbook.close(); }
}

describe("native PivotTable value display", () => {
  it("writes legacy attributes, parent extensions and real worksheet percentage styles and errors", async () => {
    const bytes = await writeValues();
    const parts = unzipSync(bytes);
    const definition = Object.keys(parts).find(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))!;
    const layout = strFromU8(parts[definition]!);
    const report = strFromU8(parts["xl/worksheets/sheet2.xml"]!);
    for (const mode of ["percentOfCol", "percentOfRow", "percentOfTotal", "index"]) {
      expect(layout).toMatch(new RegExp('<dataField[^>]*baseField="0" baseItem="0"[^>]*showDataAs="' + mode + '"', "u"));
    }
    for (const mode of ["percentOfParent", "percentOfParentRow", "percentOfParentCol"]) {
      expect(layout).toContain('pivotShowAs="' + mode + '"');
    }
    expect(layout).toContain('baseField="0" baseItem="0"');
    expect(layout).toContain('numFmtId="10"');
    expect(report).toMatch(/<c r="E4"[^>]+t="e"[^>]*><v>#DIV\/0!<\/v><\/c>/u);
    const reopened = openXlsx("Value display", bytes);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]?.values.map(value => value.display)).toEqual(modes);
    const workbook = await openWorkbook(reopened.snapshot, { appearance: reopened.appearance });
    const summaryId = workbook.worksheets()[1]!.id;
    const dataId = workbook.worksheets()[0]!.id;
    /** @param column - Value column. @returns Authored input, result, and effective native format. */
    function summary(column: number) {
      const cell = { sheetId: summaryId, row: 3, column };
      return { ...workbook.readCell(cell), format: workbook.readFormat(cell) };
    }
    try {
      expect(summary(3)).toMatchObject({ result: { status: "value", value: 4 / 7 }, format: { numberFormat: "0.00%" } });
      expect(summary(4)).toMatchObject({ input: { kind: "error", code: "#DIV/0!" }, result: { status: "error", code: "#DIV/0!" } });
      const commands: WorkbookCommandCall[] = [
        { name: "setCells", target: parseWorkbookRange(dataId, "D6"), params: { value: -10 } },
        { name: "refreshPivotTable", target: parseWorkbookRange(summaryId, "A1"), params: { id: workbook.pivotTables()[0]!.id } }
      ];
      await workbook.commit(workbook.prepare({ operationId: "refresh-values", baseRevision: workbook.revision, commands }).id);
      expect(summary(4)).toMatchObject({ result: { status: "value", value: 1.5 }, format: { numberFormat: "0.00%" } });
      const written = reopened.write(workbook.snapshot());
      expect(openXlsx("Updated", written).restrictions).toEqual([]);
      await workbook.undo("undo-refresh");
      expect(summary(4)).toMatchObject({ result: { status: "error", code: "#DIV/0!" } });
    } finally { await workbook.close(); }
  });

  it("opens the refreshed and saved WPS workbook with independently editable display settings", async () => {
    const bytes = readFileSync(new URL("../../../test/fixtures/native-pivot-value-display.xlsx", import.meta.url));
    const file = openXlsx("WPS Value Display", bytes);
    expect(file.restrictions).toEqual([]);
    expect(file.snapshot.pivotTables?.map(({ values }) => values[0]?.display)).toEqual([
      { mode: "percentOfCol" }, { mode: "percentOfParent", baseField: 0 }, { mode: "index" }
    ]);
    const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
    const table = workbook.pivotTables().find(({ name }) => name === "percentTotals")!;
    const { sheetId } = table.output;
    try {
      expect(workbook.readCell({ sheetId, row: 2, column: 2 }).result).toMatchObject({ status: "value", value: expect.closeTo(4 / 7) });
      expect(workbook.readCell({ sheetId, row: 2, column: 3 }).result).toEqual({ status: "error", code: "#DIV/0!" });
      await workbook.commit(workbook.prepare({ operationId: "edit-wps-values", baseRevision: workbook.revision, commands: [
        { name: "setCells", target: parseWorkbookRange(table.source.sheetId, "D2"), params: { value: 60 } },
        { name: "refreshPivotTable", target: parseWorkbookRange(sheetId, "A1"), params: { id: table.id } }
      ] }).id);
      expect(workbook.readCell({ sheetId, row: 2, column: 2 }).result).toMatchObject({ value: expect.closeTo(2 / 3) });
      const output = openXlsx("Edited WPS workbook", file.write(workbook.snapshot()));
      expect(output.restrictions).toEqual([]);
      expect(output.snapshot.pivotTables?.find(({ name }) => name === table.name)?.values[0]?.display).toEqual({ mode: "percentOfCol" });
    } finally { await workbook.close(); }
  });

  it("round-trips a parent basis located on a generated grouping field", async () => {
    const workbook = await openWorkbook(snapshot);
    try {
      await workbook.commit(workbook.prepare({ operationId: "grouped-parent-basis", baseRevision: workbook.revision, commands: [
        { name: "setPivotTable", target: parseWorkbookRange("report", "A1"), params: {
          name: "Shares by group", source: { sheetId: "data", range: "A1:D6" }, rowFields: [0, 1], columnFields: [2], filters: [],
          values: [{ field: 3, aggregate: "sum", display: { mode: "percentOfParent", baseField: 0 } }],
          memberGroups: [{ field: 0, groups: [{ name: "Coast", members: ["East", "West"] }] }]
        } }
      ] }).id);
      const bytes = createXlsx(workbook.snapshot());
      const parts = unzipSync(bytes);
      const path = Object.keys(parts).find(part => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(part))!;
      expect(strFromU8(parts[path]!)).toContain('baseField="4" baseItem="0"');
      const reopened = openXlsx("Grouped parent basis", bytes);
      expect(reopened.restrictions).toEqual([]);
      expect(reopened.snapshot.pivotTables?.[0]?.values[0]?.display).toEqual({ mode: "percentOfParent", baseField: 0 });
      expect(reopened.snapshot.sheets[1]!.cells).toContainEqual({ row: 2, column: 3, input: { kind: "value", value: 4 / 7 } });
    } finally { await workbook.close(); }
  });

  it("preserves the original bytes for an unmodeled display extension", async () => {
    const parts = unzipSync(await writeValues());
    const definition = Object.keys(parts).find(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))!;
    parts[definition] = strToU8(strFromU8(parts[definition]!).replace('pivotShowAs="percentOfParent"', 'pivotShowAs="rankAscending"'));
    const bytes = zipSync(parts);
    const file = openXlsx("Ranked", bytes);
    expect(file.restrictions).toContain("未支持的数据透视表、缓存或工作表关系");
    expect(file.write(file.snapshot)).toEqual(bytes);
  });
});

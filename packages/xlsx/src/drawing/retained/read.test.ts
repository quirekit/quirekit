import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const drawing = "xl/drawings/drawing1.xml", chart = "xl/charts/chart1.xml";
const report = "xl/worksheets/sheet2.xml", relationships = "xl/drawings/_rels/drawing1.xml.rels";
const protect = { protectChartSheets: true };
const seed: WorkbookSnapshot = {
  name: "账簿", id: "book", version: 1, revision: 0,
  sheets: [{ id: "data", name: "明细", cells: [{ row: 1, column: 1, input: { kind: "value", value: 2 } }] },
    { id: "chart", name: "图表", cells: [
      { row: 0, column: 1, input: { kind: "value", value: "收入" } },
      { row: 1, column: 0, input: { kind: "value", value: "一月" } },
      { row: 1, column: 1, input: { kind: "value", value: 33 } },
      { row: 2, column: 0, input: { kind: "value", value: "二月" } },
      { row: 2, column: 1, input: { kind: "value", value: 0 } }
    ] }]
};

/** @param type - Native chart family. @returns Standalone drawing with a fixed extent and uncached worksheet bindings. */
async function fixture(type: "column" | "line" | "pie") {
  const book = await openWorkbook(seed);
  try {
    const target = parseWorkbookRange("chart", "F2");
    const binding = { categories: { sheetId: "chart", range: "A2:A3" },
      series: [{ nameCell: { sheetId: "chart", range: "B1" }, values: { sheetId: "chart", range: "B2:B3" } }] };
    await book.commit(book.prepare({ operationId: "chart", baseRevision: 0,
      commands: [{ name: "createChart", target, params: { type, binding } }] }).id);
    const parts = unzipSync(createXlsx(book.snapshot()));
    parts[drawing] = strToU8(strFromU8(parts[drawing]!).replaceAll("twoCellAnchor", "oneCellAnchor")
      .replace(/<xdr:to>.*?<\/xdr:to>/u, '<xdr:ext cx="5400000" cy="2700000"/>'));
    parts[chart] = strToU8(strFromU8(parts[chart]!).replace(/<c:(num|str)Cache>.*?<\/c:\1Cache>/gu, ""));
    return parts;
  } finally { await book.close(); }
}

it.each(["column", "line", "pie"] as const)("protects uncached %s chart inputs and preserves each linked part on a data edit", async type => {
  const parts = await fixture(type);
  const bytes = zipSync(parts);
  expect(openXlsx("Default", bytes).restrictions).toContain("绘图或图表");
  const source = openXlsx("Local", bytes, protect);
  expect(source.restrictions).toEqual([]);
  const [data, locked] = source.snapshot.sheets;
  expect(source.protectedChartSheets).toEqual([locked!.id]);
  expect(source.worksheetRestriction).toContain("图表");
  expect(source.charts[0]?.preview.plot).toMatchObject({ series: [{ name: "收入", values: [33, 0] }] });
  expect(source.charts[0]?.sources).toHaveLength(2);
  expect(source.snapshot.charts).toBeUndefined();
  expect(source.write(source.snapshot)).toEqual(bytes);
  const edited = { ...data!, cells: [{ row: 1, column: 1, input: { kind: "value" as const, value: 75 } }] };
  const saved = source.write({ ...source.snapshot, sheets: [edited, locked!] }, { checkOpenCapacity: true });
  const after = unzipSync(saved);
  for (const path of [drawing, chart, report, relationships, "xl/worksheets/_rels/sheet2.xml.rels"]) {
    expect(after[path]).toBeDefined();
    expect(after[path]).toEqual(parts[path]);
  }
  const reopened = openXlsx("Saved", saved, protect);
  expect(reopened.snapshot.sheets[0]?.cells).toEqual(edited.cells);
  expect(reopened.charts[0]?.preview.plot).toEqual(source.charts[0]?.preview.plot);
  expect(reopened.protectedChartSheets).toEqual([reopened.snapshot.sheets[1]?.id]);
  expect(() => source.write({ ...source.snapshot, sheets: [data!, { ...locked!, cells: [] }] })).toThrow(/图表/u);
  expect(() => source.write({ ...source.snapshot, sheets: [data!, { ...locked!, name: "新表" }] })).toThrow(/图表/u);
  expect(source.original()).toEqual(bytes);
});

it("keeps other dependencies, corrupt links and unsupported graphs original-only", async () => {
  const parts = await fixture("column");
  for (const [path, transform] of [
    [chart, (s: string) => s.replaceAll("图表", "明细")],
    [chart, (s: string) => s.replaceAll("barChart", "bar3DChart")],
    [chart, (s: string) => s.replaceAll("$B$3", "$B$1048576")],
    [chart, (s: string) => s.replace("</c:chart>", "<c:extLst/></c:chart>")],
    [chart, (s: string) => s.replace("</c:numRef>", '<c:numCache><c:pt idx="0"><c:v>99</c:v></c:pt></c:numCache></c:numRef>')],
    [drawing, (s: string) => s.replace("<xdr:from>", "<xdr:from><xdr:row>0</xdr:row>")],
    [report, (s: string) => s.replace("<row ", '<row hidden="1" ')],
    [report, (s: string) => s.replace("<v>33</v>", "<f>1+32</f><v>33</v>")],
    [relationships, (s: string) => s.replace("</Relationships>", '<Relationship Id="extra" Type="unknown" Target="../charts/chart1.xml"/></Relationships>')],
    ["xl/worksheets/_rels/sheet1.xml.rels", () => strFromU8(parts[relationships]!)],
    [drawing, (s: string) => s.replace("<xdr:clientData", "<xdr:pic/><xdr:clientData")]
  ] as const) {
    const before = strFromU8(parts[path] ?? new Uint8Array());
    const changed = transform(before);
    expect(changed).not.toEqual(before);
    const bytes = zipSync({ ...parts, [path]: strToU8(changed) });
    const source = openXlsx("Unsupported", bytes, protect);
    expect(source.restrictions.length, path).toBeGreaterThan(0);
    expect(source.protectedChartSheets).toBeUndefined();
    expect(source.write(source.snapshot)).toEqual(bytes);
  }
});

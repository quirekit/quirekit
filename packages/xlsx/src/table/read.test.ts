import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../index";
import { readTheme } from "../styles/color";
import { createXlsxBuiltinTableStyles } from "./styles/builtin";

const sheetPath = "xl/worksheets/sheet1.xml";
const sheetRelations = "xl/worksheets/_rels/sheet1.xml.rels";
const tablePath = "xl/tables/table1.xml";
const sheetNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relNs = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "ledger", name: "Ledger", sheets: [{ id: "sample", name: "Sample", cells: [
  { row: 0, column: 0, input: { kind: "value", value: "Name" } },
  { row: 0, column: 1, input: { kind: "value", value: "Amount" } },
  { row: 1, column: 0, input: { kind: "value", value: 4.75 } },
  { row: 1, column: 1, input: { kind: "value", value: 5.25 } }
], formats: [
  { row: 1, column: 1, format: { background: "#AACCEE", numberFormat: "0.000" } }
] }] };

it("round-trips the new data of an ordinary imported table while keeping the original definition", async () => {
  const bytes = pack(`<table xmlns="${sheetNs}" id="1" displayName="Ledger" ref="A1:B5"><autoFilter ref="A1:B5"/><tableColumns count="2"><tableColumn id="1" name="Name"/><tableColumn id="2" name="Amount"/></tableColumns><tableStyleInfo name="TableStyleLight9" showRowStripes="1"/></table>`);
  const file = openXlsx("Ledger", bytes);
  expect(file.restrictions).toEqual([]);
  const sheetId = file.snapshot.sheets[0]!.id;
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    expect(book.prepare({ operationId: "absent-totals", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange(sheetId, "D1"), params: { formula: "=SUM(Ledger[#Totals])" } }
    ] }).changedCells).toBe(1);
    await book.commit(book.prepare({ operationId: "data", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange(sheetId, "B2"), params: { value: 17.5 } }
    ] }).id);
    const output = file.write(book.snapshot());
    const saved = unzipSync(output), original = unzipSync(bytes);
    expect(saved[tablePath]).toEqual(original[tablePath]);
    expect(saved[sheetRelations]).toEqual(original[sheetRelations]);
    const reopened = openXlsx("Updated ledger", output);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.sheets[0]?.cells).toContainEqual({ row: 1, column: 1, input: { kind: "value", value: 17.5 } });
    await book.undo("undo-data");
    expect(file.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

it("renames the physical header and native column under the original relationship and column ID", async () => {
  const bytes = pack(`<table xmlns="${sheetNs}" id="1" displayName="Ledger" ref="A1:B5"><autoFilter ref="A1:B5"/><tableColumns count="2"><tableColumn id="7" name="Name"/><tableColumn id="12" name="Amount"/></tableColumns><tableStyleInfo name="TableStyleLight9" showRowStripes="1"/></table>`);
  const original = unzipSync(bytes);
  const file = openXlsx("Ledger", bytes);
  const table = file.snapshot.structuredTables![0]!;
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    await book.commit(book.prepare({ operationId: "rename-heading", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange(table.range.sheetId, "B1"), params: { value: "Net [USD]" } }
    ] }).id);
    const output = file.write(book.snapshot());
    const parts = unzipSync(output);
    expect(parts[sheetRelations]).toEqual(original[sheetRelations]);
    expect(strFromU8(parts[tablePath]!)).toContain('<tableColumn id="12" name="Net [USD]"/>');
    expect(strFromU8(parts[tablePath]!)).toContain('<tableStyleInfo name="TableStyleLight9" showRowStripes="1"/>');
    const reopened = openXlsx("Renamed", output);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.structuredTables?.[0]).toMatchObject({ id: table.id, columns: ["Name", "Net [USD]"] });
    expect(reopened.snapshot.sheets[0]?.cells).toContainEqual({ row: 0, column: 1, input: { kind: "value", value: "Net [USD]" } });
    await book.undo("undo-heading");
    expect(file.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

it("reads WPS multi-color table filters and saves both unfilled and combined selections", async () => {
  const sheet = seed.sheets[0]!;
  const range = parseWorkbookRange(sheet.id, "A1:B5");
  const bytes = createXlsx({ ...seed, sheets: [{
    ...sheet, cells: [...sheet.cells, ...[2, 3, 4].map(row => ({ row, column: 1, input: { kind: "value" as const, value: row } }))],
    formats: [...sheet.formats!, { row: 3, column: 1, format: { background: "#FFFFFF" } }]
  }], structuredTables: [{ id: "items", name: "Ledger", range, columns: ["Name", "Amount"], header: true, totals: false, showFilter: true }] });
  const parts = unzipSync(bytes);
  const noFill = '<dxf><fill><patternFill patternType="none"/></fill></dxf>';
  const blueFill = '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFAACCEE"/><bgColor rgb="FF000000"/></patternFill></fill></dxf>';
  parts["xl/styles.xml"] = strToU8(strFromU8(parts["xl/styles.xml"]!).replace("</styleSheet>", `<dxfs count="1">${blueFill}</dxfs></styleSheet>`));
  parts[tablePath] = strToU8(strFromU8(parts[tablePath]!).replace('<autoFilter ref="A1:B5"/>',
    `<autoFilter ref="A1:B5" xmlns:etc="http://www.wps.cn/officeDocument/2017/etCustomData" etc:filterBottomFollowUsedRange="0"><filterColumn colId="1"><colorFilter dxfId="0"/><extLst><colorFilter dxfId="0"/><colorFilter dxfId="1"/><dxfs count="2">${noFill}${blueFill}</dxfs></extLst></filterColumn></autoFilter>`));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace(/<row r="([45])">/gu, '<row r="$1" hidden="1">'));
  const file = openXlsx("WPS colors", zipSync(parts));
  const table = file.snapshot.structuredTables![0]!;
  const sheetId = table.range.sheetId;
  expect(file.restrictions).toEqual([]);
  expect(table.filter).toMatchObject({ hiddenRows: [3], columns: [{ column: 1, rule: { kind: "color", source: "fill", colors: [null, "#AACCEE"] } }] });
  expect(file.appearance.sheets.get(sheetId)?.rows.get(4)?.hidden).toBe(true);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const target = table.range;
    for (const [selection, hiddenRows] of [[{ color: null }, [1, 3]], [{ colors: [null, "#FFFFFF"] }, [1]]] as const) {
      await book.commit(book.prepare({ operationId: `set-colors-${book.revision}`, baseRevision: book.revision, commands: [{
        name: "setStructuredTableFilter", target, params: { id: table.id, columns: [
          { column: "B", rule: { kind: "color", source: "fill", ...selection } }
        ] }
      }] }).id);
      const saved = file.write(book.snapshot());
      const styles = strFromU8(unzipSync(saved)["xl/styles.xml"]!);
      const tableXml = strFromU8(unzipSync(saved)[tablePath]!);
      expect(tableXml).toContain("<colorFilter dxfId=");
      if ("color" in selection) expect(styles).toContain(noFill);
      else expect(tableXml).toContain('values="none #FFFFFF"');
      const reopened = openXlsx("Saved colors", saved);
      expect(reopened.restrictions).toEqual([]);
      expect(reopened.snapshot.structuredTables?.[0]?.filter).toMatchObject({ hiddenRows,
        columns: [{ column: 1, rule: { kind: "color", source: "fill", ...selection } }] });
      expect(reopened.appearance.sheets.get(sheetId)?.rows.get(4)?.hidden).toBe(true);
    }
  } finally { await book.close(); }
});

it("reopens an applied native table filter and clears only its rows while preserving button settings", async () => {
  const parts = unzipSync(pack(`<table xmlns="${sheetNs}" id="1" displayName="Ledger" ref="A1:B5"><autoFilter ref="A1:B5"><filterColumn colId="0" hiddenButton="1"><filters blank="1"/></filterColumn></autoFilter><tableColumns count="2"><tableColumn id="1" name="Name"/><tableColumn id="2" name="Amount"/></tableColumns></table>`));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace('<row r="2">', '<row r="2" hidden="1">')
    .replace("</sheetData>", '<row r="3" hidden="1"/></sheetData>'));
  const file = openXlsx("Filtered ledger", zipSync(parts));
  expect(file.restrictions).toEqual([]);
  const table = file.snapshot.structuredTables![0]!;
  expect(table.filter?.hiddenRows).toEqual([1]);
  const sheetId = table.range.sheetId;
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    expect(book.readAxisDimension(sheetId, "row", 1).hidden).toBe(false);
    expect(book.readAxisDimension(sheetId, "row", 2).hidden).toBe(true);
    await book.commit(book.prepare({ operationId: "clear", baseRevision: 0, commands: [
      { name: "clearStructuredTableFilter", target: table.range, params: { id: table.id } }
    ] }).id);
    const saved = file.write(book.snapshot());
    const written = unzipSync(saved);
    expect(strFromU8(written[tablePath]!)).toContain('<filterColumn colId="0" hiddenButton="1"/>');
    expect(written[sheetRelations]).toEqual(parts[sheetRelations]);
    const reopened = openXlsx("Cleared ledger", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.structuredTables?.[0]?.filter).toBeUndefined();
    expect(reopened.appearance.sheets.get(sheetId)?.rows.get(1)?.hidden).toBeFalsy();
    expect(reopened.appearance.sheets.get(sheetId)?.rows.get(2)?.hidden).toBe(true);

    await book.undo("restore-filter");
    await book.commit(book.prepare({ operationId: "edit-filter-value", baseRevision: book.revision, commands: [
      { name: "clearCells", target: parseWorkbookRange(sheetId, "A2"), params: {} }
    ] }).id);
    const beforeReapply = openXlsx("Saved mask", file.write(book.snapshot()));
    expect(beforeReapply.snapshot.structuredTables?.[0]?.filter?.hiddenRows).toEqual([1]);
    await book.commit(book.prepare({ operationId: "reapply", baseRevision: book.revision, commands: [
      { name: "reapplyStructuredTableFilter", target: table.range, params: { id: table.id } }
    ] }).id);
    expect(book.filteredRows(sheetId)).toEqual([]);
    expect(book.readAxisDimension(sheetId, "row", 2).hidden).toBe(true);
  } finally { await book.close(); }
});

it("keeps the original cached formula when a source reference selects disjoint table sections", () => {
  const parts = unzipSync(pack(`<table xmlns="${sheetNs}" id="1" displayName="Ledger" ref="A1:B5" totalsRowCount="1"><tableColumns count="2"><tableColumn id="1" name="Name"/><tableColumn id="2" name="Amount"/></tableColumns></table>`));
  const workbookPath = "xl/workbook.xml";
  parts[workbookPath] = strToU8(strFromU8(parts[workbookPath]!).replace('fullCalcOnLoad="1"', 'fullCalcOnLoad="0" calcCompleted="1"'));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace("</row>",
    '<c r="D1"><f>COUNT(Ledger[[#Headers],[#Totals],[Amount]])</f><v>0</v></c></row>'));
  const bytes = zipSync(parts);
  const file = openXlsx("Ledger", bytes);
  expect(file.restrictions).toEqual(["结构化引用包含暂未支持的组合"]);
  expect(file.snapshot.formulaResults).toContainEqual(expect.objectContaining({ row: 0, column: 3, result: { status: "value", value: 0 } }));
  expect(file.write(file.snapshot)).toEqual(bytes);
});

it("writes a new native definition and updates its existing relationship after reopen", async () => {
  const first = await openWorkbook(seed);
  let bytes: Uint8Array;
  try {
    await first.commit(first.prepare({ operationId: "create-table", baseRevision: 0, commands: [
      { name: "setStructuredTable", target: parseWorkbookRange("sample", "A1:B3"), params: { name: "Sales" } }
    ] }).id);
    bytes = createXlsx(first.snapshot());
  } finally { await first.close(); }
  const file = openXlsx("Ledger", bytes);
  expect(file.restrictions).toEqual([]);
  const before = file.snapshot.structuredTables?.[0]!;
  expect(before).toMatchObject({ name: "Sales", columns: ["Name", "Amount"], showFilter: true });
  const second = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    await second.commit(second.prepare({ operationId: "save-table", baseRevision: 0, commands: [
      { name: "setStructuredTable", target: parseWorkbookRange(before.range.sheetId, "A1:C4"), params: { id: before.id, name: "Revenue", showFilter: false } }
    ] }).id);
    const saved = file.write(second.snapshot());
    const parts = unzipSync(saved);
    expect(parts[sheetRelations]).toEqual(unzipSync(bytes)[sheetRelations]);
    expect(strFromU8(parts[tablePath]!)).toMatch(/ref="A1:C4"/u);
    expect(strFromU8(parts[tablePath]!)).not.toContain("<autoFilter");
    const reopened = openXlsx("Ledger", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.structuredTables?.[0]).toMatchObject({ name: "Revenue", columns: ["Name", "Amount", "Column3"], showFilter: false });
    await second.undo("undo-definition");
    expect(file.write(second.snapshot())).toEqual(bytes);
    await second.commit(second.prepare({ operationId: "another-table", baseRevision: second.revision, commands: [
      { name: "setStructuredTable", target: parseWorkbookRange(before.range.sheetId, "D1:E4"), params: { name: "Other" } }
    ] }).id);
    const combined = file.write(second.snapshot());
    const reloaded = openXlsx("Ledger", combined);
    expect(reloaded.restrictions).toEqual([]);
    expect(reloaded.snapshot.structuredTables?.map(table => table.name)).toEqual(["Sales", "Other"]);
    expect(unzipSync(combined)[tablePath]).toEqual(unzipSync(bytes)[tablePath]);
  } finally { await second.close(); }
});

/** @param table - Actual SpreadsheetML table part. @param styles - Optional additions to the native shared styles.
 * @param columns - Optional source metadata for default column formatting.
 * @returns A workbook with a table relationship anchored in the first sheet. */
function pack(table: string, styles = "", columns = ""): Uint8Array {
  const parts = unzipSync(createXlsx(seed));
  parts[tablePath] = strToU8(table);
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace("<sheetData>", columns + "<sheetData>").replace("</worksheet>",
    `<tableParts count="1"><tablePart xmlns:r="${relNs}" r:id="rId21"/></tableParts></worksheet>`));
  parts[sheetRelations] = strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId21" Type="${relNs}/table" Target="../tables/table1.xml"/></Relationships>`);
  parts["[Content_Types].xml"] = strToU8(strFromU8(parts["[Content_Types].xml"]!).replace("</Types>",
    '<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/></Types>'));
  if (styles) parts["xl/styles.xml"] = strToU8(strFromU8(parts["xl/styles.xml"]!).replace("</styleSheet>", styles + "</styleSheet>"));
  return zipSync(parts);
}

it("resolves all sixty ordinary table presets against the file theme", () => {
  const theme = readTheme(undefined).map((color, index) => index === 4 ? "#5B9BD5" : color);
  const preset = createXlsxBuiltinTableStyles(theme);
  for (const [family, count] of [["light", 21], ["medium", 28], ["dark", 11]] as const) {
    for (let i = 1; i <= count; i++) expect(preset(`tablestyle${family}${i}`)?.headerRow).toBeDefined();
    expect(preset(`tablestyle${family}${count + 1}`)).toBeUndefined();
  }
  expect(preset("tablestylelight9")?.headerRow?.format).toEqual({ background: "#5B9BD5", color: "#FFFFFF", bold: true });
  expect(preset("pivottablelight1")).toBeUndefined();
});

it("retains built-in table styling, direct cell styling and a native filter without changing the source package", async () => {
  const bytes = pack(`<table xmlns="${sheetNs}" id="1" displayName="Ledger" name="Ledger" ref="A1:B5"><autoFilter ref="A1:B5"><filterColumn colId="1" hiddenButton="1"/></autoFilter><tableColumns count="2"><tableColumn id="1" name="Name"/><tableColumn id="2" name="Amount"/></tableColumns><tableStyleInfo name="TableStyleLight9" showRowStripes="1"/></table>`,
    "", '<cols><col min="1" max="1" style="1"/></cols>');
  const source = openXlsx("Ledger", bytes);
  const id = source.snapshot.sheets[0]!.id;
  const table = source.appearance.sheets.get(id)?.tables?.[0];
  expect(table).toMatchObject({ name: "Ledger", range: parseWorkbookRange(id, "A1:B5"),
    filter: { value: { range: parseWorkbookRange(id, "A1:B5"), columns: [] }, hiddenButtons: [1] } });
  expect(source.snapshot.sheets[0]?.autoFilter).toBeUndefined();
  const book = await openWorkbook(source.snapshot, { appearance: source.appearance, isEditable: () => false });
  try {
    expect(book.readFormat({ sheetId: id, row: 0, column: 0 })).toMatchObject({ background: "#4F81BD", color: "#FFFFFF", bold: true });
    expect(book.readFormat({ sheetId: id, row: 1, column: 0 }).numberFormat).toBe("General");
    expect(book.readFormat({ sheetId: id, row: 2, column: 0 }).borders?.top).toEqual({ stroke: "thin", color: "#4F81BD" });
    expect(book.readFormat({ sheetId: id, row: 1, column: 1 })).toMatchObject({ background: "#AACCEE", numberFormat: "0.000" });
    expect(book.readFormat({ sheetId: id, row: 5, column: 0 }).borders).toBeUndefined();
    expect(source.restrictions).toEqual([]);
    expect(source.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

it("applies custom stripe widths, column and header precedence and a differential number format", async () => {
  const styles = `<dxfs count="3">
  <dxf><fill><patternFill patternType="solid"><fgColor rgb="FF94ADDC"/></patternFill></fill></dxf>
  <dxf><fill><patternFill patternType="solid"><fgColor rgb="FFECCC88"/></patternFill></fill><numFmt numFmtId="164" formatCode="0.00%"/></dxf>
  <dxf><font><b/><color rgb="FFFAFAFA"/></font><fill><patternFill patternType="solid"><fgColor rgb="FF335566"/></patternFill></fill></dxf>
  </dxfs><tableStyles count="1" defaultTableStyle="House"><tableStyle name="House" table="1" count="3">
  <tableStyleElement type="headerRow" dxfId="2"/><tableStyleElement type="firstRowStripe" size="2" dxfId="1"/><tableStyleElement type="firstColumnStripe" dxfId="0"/>
  </tableStyle></tableStyles>`;
  const bytes = pack(`<table xmlns="${sheetNs}" id="1" displayName="Ledger" ref="A1:B5"><tableColumns count="2"><tableColumn id="1" name="Name"/><tableColumn id="2" name="Amount"/></tableColumns><tableStyleInfo showRowStripes="true" showColumnStripes="1"/></table>`, styles);
  const source = openXlsx("Ledger", bytes);
  const sheetId = source.snapshot.sheets[0]!.id;
  const book = await openWorkbook(source.snapshot, { appearance: source.appearance, isEditable: () => false });
  try {
    expect(book.readFormat({ sheetId, row: 0, column: 0 })).toMatchObject({ background: "#335566", color: "#FAFAFA", bold: true });
    expect(book.readFormat({ sheetId, row: 2, column: 0 })).toMatchObject({ background: "#ECCC88", numberFormat: "0.00%" });
    expect(book.readFormat({ sheetId, row: 3, column: 0 }).background).toBe("#94ADDC");
    expect(book.readFormat({ sheetId, row: 4, column: 0 }).background).toBe("#ECCC88");
    expect(book.snapshot().sheets[0]?.cells).toHaveLength(4);
    expect(source.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

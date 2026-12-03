import { Buffer } from "node:buffer";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../index";

const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "orders", name: "Orders", sheets: [
    { id: "sales", name: "Q1, O'Brien", cells: [{ row: 1, column: 1, input: { kind: "value", value: "0007" } }],
      formats: [{ row: 1, column: 2, format: { background: "#DDEBDD" } }] },
    { id: "summary", name: "Summary", cells: [{ row: 0, column: 0, input: { kind: "value", value: 21 } }] }
  ]
};
const workbookPart = "xl/workbook.xml";
const firstSheet = "xl/worksheets/sheet1.xml";
const secondSheet = "xl/worksheets/sheet2.xml";

/** @param printArea - Optional print definition to place on the first worksheet. @returns Ordinary XLSX with source layout and native identifiers. */
function sourceWorkbook(printArea?: string): Uint8Array {
  const parts = unzipSync(createXlsx(seed));
  parts[workbookPart] = strToU8(strFromU8(parts[workbookPart]!)
    .replace("<sheets>", '<bookViews><workbookView activeTab="1" firstSheet="1"/></bookViews><sheets>')
    .replace("</sheets>", "</sheets>" + (printArea
      ? '<definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">' + printArea + "</definedName>"
        + '<definedName name="_xlnm.Print_Titles" localSheetId="0">\'Q1, O\'\'Brien\'!$1:$2,\'Q1, O\'\'Brien\'!$A:$B</definedName></definedNames>'
      : "")));
  parts[firstSheet] = strToU8(strFromU8(parts[firstSheet]!)
    .replace("<sheetData>", '<sheetViews><sheetView workbookViewId="0" tabSelected="1"/></sheetViews>'
      + '<cols><col min="2" max="3" width="21" customWidth="1"/></cols><sheetData>')
    .replace('<row r="2">', '<row r="2" ht="29" customHeight="1">'));
  return zipSync(parts);
}

it("retains an independent original archive when a Node caller supplies a Buffer", () => {
  const parts = unzipSync(sourceWorkbook());
  parts[workbookPart] = strToU8(strFromU8(parts[workbookPart]!)
    .replace("<bookViews>", '<workbookProtection lockStructure="1"/><bookViews>'));
  const bytes = zipSync(parts);
  const input = Buffer.from(bytes);
  const opened = openXlsx("Locked workbook", input);
  expect(opened.restrictions).toContain("工作簿保护");
  input[0] = 0;
  const download = opened.original();
  expect(new Uint8Array(download)).toEqual(bytes);
  download[1] = 0;
  expect(new Uint8Array(opened.write(opened.snapshot))).toEqual(bytes);
});

it("registers new and copied native parts, removes deleted parts and remaps the source view and print definitions", async () => {
  const bytes = sourceWorkbook("'Q1, O''Brien'!$B$2:$C$8,'Q1, O''Brien'!$F$2:$G$8");
  const file = openXlsx("Orders", bytes);
  const [sales, summary] = file.snapshot.sheets;
  expect(file.initialWorksheetId).toBe(summary!.id);
  const original = parseWorkbookRange(sales!.id, "A1");
  const totals = parseWorkbookRange(summary!.id, "A1");
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions });
  try {
    expect(file.restrictions).toEqual([]);
    expect(file.worksheetRestriction).toBeUndefined();
    const candidate = workbook.prepare({ operationId: "edit-directory", baseRevision: 0, commands: [
      { name: "renameWorksheet", target: original, params: { name: "Q1 source" } },
      { name: "duplicateWorksheet", target: original, params: { name: "Q1, O'Brien copy" } },
      { name: "addWorksheet", target: totals, params: { name: "Adjustments" } },
      { name: "moveWorksheet", target: totals, params: { position: 1 } },
      { name: "deleteWorksheet", target: original, params: {} }
    ] });
    await workbook.commit(candidate.id);
    const copy = workbook.worksheets()[1]!;
    expect(workbook.axisRestriction(copy.id)).toBeUndefined();
    expect(workbook.worksheetView(copy.id).printLayout?.areas).toHaveLength(2);
    const output = file.write(workbook.snapshot());
    const native = unzipSync(output);
    expect(native[firstSheet]).toBeUndefined();
    expect(native[secondSheet]).toEqual(unzipSync(bytes)[secondSheet]);
    expect(strFromU8(native["[Content_Types].xml"]!)).not.toContain("/" + firstSheet);
    const xml = strFromU8(native[workbookPart]!);
    expect(xml).toContain('activeTab="0" firstSheet="0"');
    expect(xml).toContain('<sheet name="Summary" sheetId="2" r:id="rId2"/>');
    expect(xml).toContain('name="_xlnm.Print_Area" localSheetId="1">\'Q1, O\'\'Brien copy\'!$B$2:$C$8,\'Q1, O\'\'Brien copy\'!$F$2:$G$8');
    expect(xml).toContain('name="_xlnm.Print_Titles" localSheetId="1">\'Q1, O\'\'Brien copy\'!$1:$2,\'Q1, O\'\'Brien copy\'!$A:$B');
    expect(strFromU8(native["xl/worksheets/sheet3.xml"]!)).not.toContain("tabSelected");
    const reopened = openXlsx("Orders", output);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.initialWorksheetId).toBe(summary!.id);
    expect(reopened.snapshot.sheets.map(sheet => sheet.name)).toEqual(["Summary", "Q1, O'Brien copy", "Adjustments"]);
    const copied = reopened.snapshot.sheets[1]!;
    expect(copied.cells).toMatchObject([{ row: 1, column: 1, input: { value: "0007" } }]);
    const layout = reopened.appearance.sheets.get(copied.id)!;
    expect(layout.rows.get(1)).toEqual(file.appearance.sheets.get(sales!.id)?.rows.get(1));
    expect(layout.columns).toEqual(file.appearance.sheets.get(sales!.id)?.columns);
    expect(reopened.appearance.styles[layout.cellStyles[1]![2]!]?.background).toBe("#DDEBDD");
    await workbook.undo("restore-directory");
    expect(file.write(workbook.snapshot())).toEqual(bytes);
  } finally { await workbook.close(); }
});

it.each(["missing", "99", "0"])("selects the first visible worksheet when the activeTab is %s", activeTab => {
  const parts = unzipSync(sourceWorkbook());
  parts[workbookPart] = strToU8(strFromU8(parts[workbookPart]!)
    .replace(' activeTab="1"', activeTab === "missing" ? "" : ` activeTab="${activeTab}"`)
    .replace('<sheet name="Q1, O\'Brien"', '<sheet state="veryHidden" name="Q1, O\'Brien"'));
  const bytes = zipSync(parts);
  const file = openXlsx("Orders", bytes);
  expect(file.snapshot.sheets.map(sheet => sheet.name)).toEqual(["Q1, O'Brien", "Summary"]);
  expect(file.initialWorksheetId).toBe(file.snapshot.sheets[1]!.id);
  expect(file.snapshot.sheets[0]?.visibility).toBe("veryHidden");
  expect(file.restrictions).toEqual([]);
  expect(file.write(file.snapshot)).toEqual(bytes);
});

it("writes worksheet visibility without rebuilding related parts or formula caches", async () => {
  const bytes = sourceWorkbook("'Q1, O''Brien'!$B$2:$C$8");
  const file = openXlsx("Orders", bytes);
  const sheetId = file.snapshot.sheets[1]!.id;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const candidate = workbook.prepare({ operationId: "hide-summary", baseRevision: 0, commands: [{
      name: "setWorksheetVisibility", target: parseWorkbookRange(sheetId, "A1"), params: { visibility: "hidden" }
    }] });
    await workbook.commit(candidate.id);
    const written = file.write(workbook.snapshot());
    const native = unzipSync(written);
    const original = unzipSync(bytes);
    for (const path of Object.keys(original)) if (path !== workbookPart) expect(native[path]).toEqual(original[path]);
    expect(strFromU8(native[workbookPart]!)).toContain('activeTab="0" firstSheet="0"');
    const reopened = openXlsx("Orders", written);
    expect(reopened.snapshot.sheets[1]).toMatchObject({ visibility: "hidden", cells: [{ input: { value: 21 } }] });
    expect(reopened.initialWorksheetId).toBe(reopened.snapshot.sheets[0]!.id);
    await workbook.undo("undo-hide");
    expect(file.write(workbook.snapshot())).toEqual(bytes);
  } finally { await workbook.close(); }
});

it("creates a workbook with a hidden first sheet and a visible native active view", () => {
  const bytes = createXlsx({ ...seed, sheets: [{ ...seed.sheets[0]!, visibility: "hidden" }, seed.sheets[1]!] });
  const file = openXlsx("Orders", bytes);
  expect(file.snapshot.sheets[0]?.visibility).toBe("hidden");
  expect(file.initialWorksheetId).toBe(file.snapshot.sheets[1]?.id);
  expect(strFromU8(unzipSync(bytes)[workbookPart]!)).toContain('activeTab="1" firstSheet="1"');
});

it("keeps a structure-protected workbook with a hidden worksheet read-only", () => {
  const parts = unzipSync(createXlsx({ ...seed, sheets: [{ ...seed.sheets[0]!, visibility: "hidden" }, seed.sheets[1]!] }));
  parts[workbookPart] = strToU8(strFromU8(parts[workbookPart]!).replace("<bookViews>", '<workbookProtection lockStructure="1"/><bookViews>'));
  const bytes = zipSync(parts);
  const file = openXlsx("Orders", bytes);
  expect(file.restrictions).toContain("工作簿保护");
  expect(file.write(file.snapshot)).toEqual(bytes);
  expect(() => file.write({ ...file.snapshot, sheets: [{ ...file.snapshot.sheets[0]!, visibility: "visible" }, file.snapshot.sheets[1]!] }))
    .toThrow(/原文件仅可原样下载/u);
});

it("duplicates the source layout at the copy revision, including relocated styled blanks", async () => {
  const file = openXlsx("Orders", sourceWorkbook());
  const original = parseWorkbookRange(file.snapshot.sheets[0]!.id, "A2");
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions });
  try {
    const candidate = workbook.prepare({ operationId: "copy-relocated", baseRevision: 0, commands: [
      { name: "insertRows", target: original, params: {} },
      { name: "duplicateWorksheet", target: original, params: { name: "Copy" } },
      { name: "insertRows", target: original, params: {} }
    ] });
    await workbook.commit(candidate.id);
    const saved = openXlsx("Orders", file.write(workbook.snapshot()));
    const [source, copy] = saved.snapshot.sheets;
    expect(source?.cells[0]?.row).toBe(3);
    expect(copy?.cells[0]?.row).toBe(2);
    const layout = saved.appearance.sheets.get(copy!.id)!;
    expect(layout.rows.get(2)).toEqual(file.appearance.sheets.get(original.sheetId)?.rows.get(1));
    expect(saved.appearance.styles[layout.cellStyles[2]![2]!]?.background).toBe("#DDEBDD");
  } finally { await workbook.close(); }
});

it("allows cell edits but protects unsupported print definitions from directory changes", async () => {
  const file = openXlsx("Orders", sourceWorkbook("OFFSET('Q1, O''Brien'!$B$2,0,0,5,2)"));
  expect(file.restrictions).toEqual([]);
  expect(file.worksheetRestriction).toMatch(/无法定位的打印区域/u);
  const workbook = await openWorkbook(file.snapshot, { worksheetRestriction: file.worksheetRestriction });
  try {
    expect(workbook.commands().map(command => command.name)).not.toContain("renameWorksheet");
    const target = parseWorkbookRange(file.snapshot.sheets[0]!.id, "A1");
    await workbook.commit(workbook.prepare({ operationId: "ordinary-edit", baseRevision: 0, commands: [
      { name: "setCells", target, params: { cells: [[{ kind: "value", value: 12 }]] } }
    ] }).id);
    const checkpoint = workbook.snapshot();
    expect(openXlsx("Orders", file.write(checkpoint)).snapshot.sheets[0]?.cells[0]?.input).toMatchObject({ value: 12 });
    expect(() => file.write({ ...checkpoint, sheets: checkpoint.sheets.map(sheet => ({ ...sheet, name: sheet.name + " copy" })) }))
      .toThrow(/无法定位的打印区域/u);
  } finally { await workbook.close(); }
});

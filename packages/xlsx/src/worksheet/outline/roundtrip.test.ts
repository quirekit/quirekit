import { openWorkbook, parseWorkbookRange, workbookOutlineGroups, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const path = "xl/worksheets/sheet1.xml";
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "outline", name: "Outline", sheets: [
  { id: "report", name: "Report", cells: ["Region", "East", "East", "West", "West"].map((value, row) =>
    ({ row, column: 0, input: { kind: "value", value } })) }
] };

/** @param book - Open worksheet. @param name - Command. @param cells - Worksheet addresses.
 * @param params - Command parameters. @returns Committed receipt. */
function edit(book: WorkbookSession, name: string, cells: string, params: unknown) {
  const sheetId = book.worksheets()[0]!.id;
  return book.commit(book.prepare({ operationId: name + book.revision, baseRevision: book.revision,
    commands: [{ name, target: parseWorkbookRange(sheetId, cells), params }] }).id);
}

it("reads WPS-style preceding and Excel-style trailing summaries from native records", async () => {
  const parts = unzipSync(createXlsx(seed));
  parts[path] = strToU8(strFromU8(parts[path]!)
    .replace("<sheetFormatPr", '<sheetPr><outlinePr summaryBelow="0" summaryRight="1"/></sheetPr><sheetFormatPr')
    .replace("<sheetData>", '<cols><col min="2" max="3" width="18" outlineLevel="1" hidden="1"/><col min="4" max="4" collapsed="1"/></cols><sheetData>')
    .replace('<row r="1">', '<row r="1" collapsed="1">')
    .replace('<row r="2">', '<row r="2" outlineLevel="1" hidden="1" ht="25">')
    .replace('<row r="3">', '<row r="3" outlineLevel="1" hidden="1">')
    .replace('<row r="4">', '<row r="4" hidden="1">'));
  const bytes = zipSync(parts);
  const file = openXlsx("Native outline", bytes);
  const sheet = file.snapshot.sheets[0]!;
  expect(file.restrictions).toEqual([]);
  expect(file.write(file.snapshot)).toEqual(bytes);
  expect(sheet.dimensions?.outline?.row?.summaryBefore).toBe(true);
  expect(sheet.dimensions?.outline?.column?.summaryBefore).toBe(false);
  expect(workbookOutlineGroups(sheet.dimensions?.outline?.row)).toEqual([{ first: 1, last: 2, level: 1, collapsed: true }]);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    await edit(book, "setWorksheetGroupCollapsed", "A2:A3", { axis: "row", level: 1, collapsed: false });
    await edit(book, "setWorksheetGroupCollapsed", "B1:C1", { axis: "column", level: 1, collapsed: false });
    const reopened = openXlsx("Reopened", file.write(book.snapshot()));
    const layout = reopened.appearance.sheets.get(sheet.id)!;
    expect(layout.rows.get(1)).toMatchObject({ hidden: false, size: 25 * 4 / 3 });
    expect(layout.rows.get(3)?.hidden).toBe(true);
    expect(layout.columns[0]).toMatchObject({ first: 1, last: 2, hidden: false, size: 18 });
    expect(workbookOutlineGroups(reopened.snapshot.sheets[0]?.dimensions?.outline?.column)[0]?.collapsed).toBe(false);
  } finally { await book.close(); }
});

it("reopens distinct fold, filter and manual causes even when nested groups share a native marker", async () => {
  const book = await openWorkbook(seed);
  try {
    await edit(book, "groupWorksheetAxis", "A2:A5", { axis: "row" });
    await edit(book, "groupWorksheetAxis", "A2:A3", { axis: "row" });
    await edit(book, "setWorksheetGroupCollapsed", "A2:A3", { axis: "row", level: 2, collapsed: true });
    await edit(book, "setWorksheetGroupCollapsed", "A2:A5", { axis: "row", level: 1, collapsed: true });
    await edit(book, "setWorksheetDimension", "A2", { axis: "row", hidden: true });
    await edit(book, "setWorksheetFilter", "A1:A5", { columns: [{ column: "A", rule: { kind: "values", values: ["East"], blanks: false } }] });
    const file = openXlsx("Three causes", createXlsx(book.snapshot()));
    expect(file.restrictions).toEqual([]);
    const session = await openWorkbook(file.snapshot, { appearance: file.appearance });
    try {
      const sheetId = session.worksheets()[0]!.id;
      expect(session.autoFilter(sheetId)?.hiddenRows).toEqual([3, 4]);
      expect(session.readAxisDimension(sheetId, "row", 1).hidden).toBe(true);
      expect(session.readAxisDimension(sheetId, "row", 2).hidden).toBe(false);
      await edit(session, "setWorksheetGroupCollapsed", "A2:A5", { axis: "row", level: 1, collapsed: false });
      expect(workbookOutlineGroups(session.worksheetOutline(sheetId)?.row)).toMatchObject([{ collapsed: false }, { collapsed: true }]);
      await edit(session, "showWorksheetOutlineLevel", "A1", { axis: "row", level: 3 });
      expect([1, 2, 3, 4].map(row => session.isCellHidden({ sheetId, row, column: 0 }))).toEqual([true, false, true, true]);
    } finally { await session.close(); }
  } finally { await book.close(); }
});

import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const path = "xl/worksheets/sheet1.xml";
const snapshot: WorkbookSnapshot = { version: 1, revision: 0, id: "orders", name: "Orders", sheets: [
  { id: "orders", name: "Orders", cells: ["Region", "East", "West"].map((value, row) => ({ row, column: 1, input: { kind: "value", value } })) },
  { id: "other", name: "Other", cells: [{ row: 0, column: 0, input: { kind: "value", value: 5 } }] }
] };

/** @returns Worksheet with a grouped OOXML column record and independent existing row metadata. */
function source(): Uint8Array {
  const parts = unzipSync(createXlsx(snapshot));
  parts[path] = strToU8(strFromU8(parts[path]!)
    .replace("<sheetData>", '<cols><col min="2" max="5" width="15.25" style="0" bestFit="1" customWidth="1"/></cols><sheetData>')
    .replace('<row r="3">', '<row r="3" ht="20" hidden="1" customHeight="1" thickBot="1">'));
  return zipSync(parts);
}

/** @param book - Current session. @param commands - Exact inputs to publish together. */
async function edit(book: WorkbookSession, ...commands: WorkbookCommandCall[]): Promise<void> {
  const candidate = book.prepare({ operationId: "dimensions-" + book.revision, baseRevision: book.revision, commands });
  await book.commit(candidate.id);
}

it("writes the same native default dimensions for new workbooks and new sheets in an existing file", async () => {
  const created = openXlsx("New book", createXlsx(snapshot));
  const first = created.snapshot.sheets[0]!.id;
  expect(created.appearance.sheets.get(first)).toMatchObject({ defaultColumnWidth: 7.8, defaultRowHeight: 18 });

  const parts = unzipSync(source());
  parts[path] = strToU8(strFromU8(parts[path]!).replace(/<sheetFormatPr[^>]*\/>/u, '<sheetFormatPr defaultColWidth="16" defaultRowHeight="24"/>'));
  const imported = openXlsx("Custom defaults", zipSync(parts));
  const id = imported.snapshot.sheets[0]!.id;
  const book = await openWorkbook(imported.snapshot, { appearance: imported.appearance });
  try {
    await edit(book, { name: "addWorksheet", target: parseWorkbookRange(id, "A1"), params: { name: "New sheet" } });
    const bytes = imported.write(book.snapshot());
    const reopened = openXlsx("Saved", bytes);
    const added = reopened.snapshot.sheets.find(sheet => sheet.name === "New sheet")!;
    expect(reopened.appearance.sheets.get(added.id)).toMatchObject({ defaultColumnWidth: 7.8, defaultRowHeight: 18 });
    expect(reopened.appearance.sheets.get(id)).toMatchObject({ defaultColumnWidth: 16, defaultRowHeight: 32 });
    expect(unzipSync(bytes)[path]).toEqual(parts[path]);
  } finally { await book.close(); }
});

it("splits native column records without losing their other properties, then recovers original bytes on undo", async () => {
  const bytes = source();
  const file = openXlsx("Orders", bytes);
  const id = file.snapshot.sheets[0]!.id;
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    await edit(book,
      { name: "setWorksheetDimension", target: parseWorkbookRange(id, "C2"), params: { axis: "column", size: 32 } },
      { name: "setWorksheetDimension", target: parseWorkbookRange(id, "B3"), params: { axis: "row", size: 42, hidden: false } },
      { name: "setWorksheetDimension", target: parseWorkbookRange(id, "F8"), params: { axis: "row", hidden: true } });
    const saved = file.write(book.snapshot());
    const parts = unzipSync(saved);
    const native = strFromU8(parts[path]!);
    expect(native).toContain('<col min="2" max="2" width="15.25" style="0" bestFit="1" customWidth="1"/>');
    expect(native).toContain('<col min="3" max="3" width="32" style="0" customWidth="1"/>');
    expect(native).toContain('<col min="4" max="5" width="15.25" style="0" bestFit="1" customWidth="1"/>');
    expect(native).toContain('<row r="3" ht="42" customHeight="1" thickBot="1">');
    expect(native).toContain('<row r="8" hidden="1"/>');
    expect(parts["xl/worksheets/sheet2.xml"]).toEqual(unzipSync(bytes)["xl/worksheets/sheet2.xml"]);
    const reopened = openXlsx("After", saved);
    expect(reopened.appearance.sheets.get(id)?.rows.get(2)).toMatchObject({ size: 56, hidden: false });
    expect(reopened.appearance.sheets.get(id)?.rows.get(7)).toMatchObject({ hidden: true });
    await book.undo("original-dimensions");
    expect(file.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

it("retains an automatic source height until the user publishes a fixed height", async () => {
  const parts = unzipSync(source());
  parts[path] = strToU8(strFromU8(parts[path]!).replace('<row r="2">', '<row r="2" ht="18" customHeight="0">'));
  const imported = openXlsx("Automatic rows", zipSync(parts));
  const id = imported.snapshot.sheets[0]!.id;
  expect(imported.appearance.sheets.get(id)?.rows.get(1)).toMatchObject({ size: 24, autoHeight: true });
  expect(imported.appearance.sheets.get(id)?.rows.get(2)?.autoHeight).toBeUndefined();
  const book = await openWorkbook(imported.snapshot, { appearance: imported.appearance });
  try {
    await edit(book, { name: "setCells", target: parseWorkbookRange(id, "A2"), params: { cells: [[{ kind: "value", value: "Updated" }]] } });
    expect(strFromU8(unzipSync(imported.write(book.snapshot()))[path]!)).toContain('<row r="2" ht="18" customHeight="0">');
    await edit(book, { name: "setWorksheetDimension", target: parseWorkbookRange(id, "B2"), params: { axis: "row", size: 30 } });
    expect(strFromU8(unzipSync(imported.write(book.snapshot()))[path]!)).toContain('<row r="2" ht="30" customHeight="1">');
  } finally { await book.close(); }
});

it("writes native visibility while preserving a separate filter mask", async () => {
  const file = openXlsx("Orders", source());
  const id = file.snapshot.sheets[0]!.id;
  const target = parseWorkbookRange(id, "B1:B3");
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    await edit(book, { name: "setWorksheetFilter", target, params: {
      columns: [{ column: "B", rule: { kind: "values", values: ["East"], blanks: false } }]
    } });
    const row = parseWorkbookRange(id, "B3");
    await edit(book, { name: "setWorksheetDimension", target: row, params: { axis: "row", hidden: false } });
    const saved = openXlsx("Still filtered", file.write(book.snapshot()));
    expect(saved.snapshot.sheets[0]?.autoFilter?.hiddenRows).toEqual([2]);
    expect(saved.appearance.sheets.get(id)?.rows.get(2)?.hidden).toBe(false);
    await edit(book, { name: "setWorksheetDimension", target: row, params: { axis: "row", hidden: true } });
    const both = openXlsx("Both filters", file.write(book.snapshot()));
    expect(both.snapshot.sheets[0]?.autoFilter?.hiddenRows).toEqual([2]);
    expect(both.appearance.sheets.get(id)?.rows.get(2)?.hidden).toBe(true);
  } finally { await book.close(); }
});

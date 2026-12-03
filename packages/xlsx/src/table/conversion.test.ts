import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot, type WorkbookStructuredTable } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../index";

const range = parseWorkbookRange("data", "A1:B3");
const first: WorkbookStructuredTable = { id: "revenue", name: "Revenue", range, columns: ["Product", "Amount"],
  header: true, totals: false, showFilter: true };
const second: WorkbookStructuredTable = { id: "flags", name: "Flags", range: parseWorkbookRange("data", "E1:E3"), columns: ["Flag"],
  header: true, totals: false, showFilter: true };
const seed: WorkbookSnapshot = { version: 1, id: "conversion", name: "Conversion", revision: 0, structuredTables: [first, second], sheets: [
  { id: "data", name: "Data", cells: [
    ...["Product", "Amount", "Alpha", 7, "Beta", 12].map((value, index) => ({ row: Math.floor(index / 2), column: index % 2, input: { kind: "value" as const, value } })),
    ...["Flag", "Yes", "No"].map((value, row) => ({ row, column: 4, input: { kind: "value" as const, value } }))
  ] }, { id: "report", name: "Report", cells: [] }
] };

it("removes only converted native parts and permits structure editing after converting the last table", async () => {
  const original = createXlsx(seed);
  const file = openXlsx("Conversion", original);
  const [revenue, flags] = file.snapshot.structuredTables!;
  const sheetId = revenue!.range.sheetId;
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions, cellShiftRestrictions: file.cellShiftRestrictions });
  /** @param id - Operation identity. @param command - Exact owner and A1 target. @returns Published receipt. */
  const apply = (id: string, command: WorkbookCommandCall) => book.commit(book.prepare({ operationId: id, baseRevision: book.revision, commands: [command] }).id);
  /** @param table - Still native definition. @returns The same operation used by the workbook UI. */
  const convert = (table: WorkbookStructuredTable): WorkbookCommandCall => ({ name: "convertStructuredTableToRange", target: table.range, params: { id: table.id } });
  try {
    const sourceParts = unzipSync(original);
    const header = book.readFormat({ sheetId, row: 0, column: 0 });
    expect(book.axisRestriction(sheetId)).toMatch(/先将表转换为区域/u);
    await apply("first", convert(revenue!));
    expect(book.axisRestriction(sheetId)).toMatch(/先将表转换为区域/u);
    const one = unzipSync(file.write(book.snapshot()));
    expect(one["xl/tables/table1.xml"]).toBeUndefined();
    expect(one["xl/tables/table2.xml"]).toEqual(sourceParts["xl/tables/table2.xml"]);
    expect(strFromU8(one["xl/worksheets/sheet1.xml"]!)).toContain('<tableParts count="1">');
    expect(strFromU8(one["xl/worksheets/_rels/sheet1.xml.rels"]!)).not.toContain("table1.xml");
    expect(strFromU8(one["[Content_Types].xml"]!)).not.toContain("table1.xml");
    expect(one["xl/worksheets/sheet2.xml"]).toEqual(sourceParts["xl/worksheets/sheet2.xml"]);

    await apply("last", convert(flags!));
    expect(book.snapshot().structuredTables).toEqual([]);
    expect(book.axisRestriction(sheetId)).toBeUndefined();
    const checkpoint = await openWorkbook(book.snapshot(), { appearance: file.appearance });
    try {
      expect(checkpoint.structuredTableAt({ sheetId, row: 0, column: 0 })).toBeUndefined();
      expect(checkpoint.readFormat({ sheetId, row: 0, column: 0 })).toEqual(header);
    } finally { await checkpoint.close(); }
    await apply("row", { name: "insertRows", target: parseWorkbookRange(sheetId, "A2"), params: { position: "before" } });
    const bytes = file.write(book.snapshot());
    const plain = unzipSync(bytes);
    expect(Object.keys(plain).filter(path => path.includes("/tables/"))).toEqual([]);
    expect(strFromU8(plain["xl/worksheets/sheet1.xml"]!)).not.toContain("tableParts");
    expect(plain["xl/worksheets/_rels/sheet1.xml.rels"]).toBeUndefined();
    const reopened = openXlsx("Plain", bytes);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.sheets[0]?.cells).toContainEqual({ row: 2, column: 1, input: { kind: "value", value: 7 } });

    await apply("copy", { name: "duplicateWorksheet", target: parseWorkbookRange(sheetId, "A1"), params: { name: "Copy" } });
    const copied = openXlsx("With copy", file.write(book.snapshot()));
    expect(copied.restrictions).toEqual([]);
    expect(copied.snapshot.structuredTables ?? []).toEqual([]);
    expect(copied.snapshot.sheets.find(sheet => sheet.name === "Copy")?.cells)
      .toContainEqual(expect.objectContaining({ row: 2, column: 1, input: { kind: "value", value: 7 } }));
    await book.undo("undo-copy");
    await book.undo("undo-row");
    await book.undo("undo-last");
    expect(book.axisRestriction(sheetId)).toMatch(/先将表转换为区域/u);
    await book.undo("undo-first");
    expect(file.write(book.snapshot())).toEqual(original);
  } finally { await book.close(); }
});

import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { unzipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, createXlsxBundle, openXlsx } from "../index";

const seed: WorkbookSnapshot = { id: "assembly-file", version: 1, name: "Ledger", revision: 0, dateSystem: "1904", sheets: [
  { id: "ledger", name: "Ledger <A>", cells: [
    { row: 1, column: 1, input: { kind: "value", value: "Period" } },
    { row: 2, column: 1, input: { kind: "value", value: "0007" } },
    { row: 2, column: 2, input: { kind: "value", value: 5 } },
    { row: 3, column: 1, input: { kind: "value", value: "=A1" } }
  ], merges: [parseWorkbookRange("ledger", "B2:C2")],
  formats: [{ row: 2, column: 2, format: { numberFormat: "yyyy-mm-dd", bold: true } }] },
  { id: "archive", name: "Ledger >A<", cells: [{ row: 0, column: 0, input: { kind: "value", value: true } }], formats: [
    { row: 3, column: 3, format: { numberFormat: "0.00%", background: "#DEADBA" } }
  ] },
  { id: "other", name: "Unaffected", cells: [{ row: 8, column: 4, input: { kind: "value", value: 6 } }] }
] };

it("creates standalone XLSX entries with stable safe names, typed values, dates, formats and complete merges", async () => {
  const workbook = await openWorkbook(seed, { isEditable: () => false });
  const target = parseWorkbookRange("ledger", "B2:C4");
  try {
    expect(() => workbook.tableAssemblyCopies(target, { kind: "copyWorksheetTables", options: {
      sources: [{ sheetId: "ledger", range: "B2:B4" }]
    } })).toThrow(/whole merged area/u);
    const copies = workbook.tableAssemblyCopies(target, { kind: "copyWorksheetTables", options: {
      sources: [{ sheetId: "ledger", range: "B2:C4" }, { sheetId: "archive", range: "A1" }]
    } });
    const files = unzipSync(createXlsxBundle(copies));
    expect(Object.keys(files)).toEqual(["Ledger  A.xlsx", "Ledger  A (2).xlsx"]);
    const file = openXlsx("Split", files["Ledger  A.xlsx"]!);
    const first = file.snapshot.sheets[0]!;
    expect(file.snapshot.dateSystem).toBe("1904");
    expect(first.merges).toMatchObject([parseWorkbookRange(first.id, "A1:B1")]);
    expect(first.cells).toContainEqual({ row: 1, column: 0, input: { kind: "value", value: "0007" } });
    expect(first.cells).toContainEqual({ row: 1, column: 1, input: { kind: "value", value: 5 } });
    expect(first.cells).toContainEqual({ row: 2, column: 0, input: { kind: "value", value: "=A1" } });
    const styleId = file.appearance.sheets.get(first.id)?.cellStyles[1]?.[1] ?? -1;
    expect(file.appearance.styles[styleId]).toMatchObject({ numberFormat: "yyyy-mm-dd", bold: true });
    expect(openXlsx("Copy", files["Ledger  A (2).xlsx"]!).snapshot.sheets[0]?.cells[0]?.input).toEqual({ kind: "value", value: true });
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

it("round-trips overwritten imported formatting while leaving unrelated worksheet parts intact", async () => {
  const bytes = createXlsx(seed);
  const file = openXlsx("Ledger", bytes);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  const [ledger, archive, other] = workbook.worksheets().map(sheet => sheet.id);
  const target = parseWorkbookRange(ledger!, "B3");
  try {
    const edit = workbook.prepare({ operationId: "merge-import", baseRevision: 0, commands: [{ name: "mergeTables", target, params: {
      headers: 0, sources: [{ sheetId: ledger, range: "B3" }, { sheetId: archive, range: "A1" }],
      destination: { kind: "range", sheetId: archive, start: "D4" }
    } }] });
    await workbook.commit(edit.id);
    const saved = file.write(workbook.snapshot());
    expect(unzipSync(saved)["xl/worksheets/sheet3.xml"]).toEqual(unzipSync(bytes)["xl/worksheets/sheet3.xml"]);
    const reopened = openXlsx("Ledger", saved);
    const readable = await openWorkbook(reopened.snapshot, { appearance: reopened.appearance });
    try {
      const address = { sheetId: archive!, row: 3, column: 3 };
      expect(readable.readCell(address).input).toEqual({ kind: "value", value: "0007" });
      expect(readable.readCell({ ...address, row: 4 }).input).toEqual({ kind: "value", value: true });
      expect(["General", undefined]).toContain(readable.readFormat(address).numberFormat);
      expect(readable.readFormat(address).background).toBeUndefined();
      expect(readable.sheetName(other!)).toBe("Unaffected");
      expect(reopened.snapshot.dateSystem).toBe("1904");
    } finally { await readable.close(); }
    await workbook.undo("undo-xlsx-combine");
    expect(file.write(workbook.snapshot())).toEqual(bytes);
  } finally { await workbook.close(); }
});

it("reopens saved merge settings on the serialized worksheet IDs and writes a refreshed result in place", async () => {
  const file = openXlsx("Ledger", createXlsx(seed));
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  const [ledger, archive] = workbook.worksheets().map(({ id }) => id);
  let saved: Uint8Array;
  try {
    const candidate = workbook.prepare({ operationId: "save-merge", baseRevision: 0, commands: [{
      name: "mergeTables", target: parseWorkbookRange(ledger!, "B3"), params: {
        headers: 0, followSourceRows: true, sourceColumn: "原始 <表>", sources: [{ sheetId: ledger, range: "B3" }, { sheetId: archive, range: "A1" }],
        destination: { kind: "sheet", name: "合并结果" }
      }
    }] });
    await workbook.commit(candidate.id);
    saved = file.write(workbook.snapshot());
  } finally { await workbook.close(); }

  const reopened = openXlsx("Ledger", saved);
  const combined = reopened.snapshot.sheets.find(sheet => sheet.name === "合并结果")!;
  expect(reopened.snapshot.tableMergeRecipes).toEqual([{
    output: parseWorkbookRange(combined.id, "A1:B2"),
    options: { headers: 0, followSourceRows: true, sourceColumn: "原始 <表>",
      sources: [{ sheetId: ledger, range: "B3" }, { sheetId: archive, range: "A1" }] }
  }]);
  expect(reopened.write(reopened.snapshot)).toEqual(saved);

  const session = await openWorkbook(reopened.snapshot, { appearance: reopened.appearance });
  try {
    const target = parseWorkbookRange(combined.id, "A1");
    const candidate = session.prepare({ operationId: "refresh-reopened", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange(archive!, "A2"), params: { value: 125 } },
      { name: "remergeTables", target, params: { overwrite: true } }
    ] });
    await session.commit(candidate.id);
    const result = openXlsx("Ledger", reopened.write(session.snapshot())).snapshot;
    expect(result.sheets.find(({ id }) => id === combined.id)?.cells).toEqual(expect.arrayContaining([
      { row: 0, column: 0, input: { kind: "value", value: "0007" } },
      { row: 2, column: 0, input: { kind: "value", value: true } },
      { row: 3, column: 0, input: { kind: "value", value: 125 } }
    ]));
    expect(result.tableMergeRecipes?.[0]?.output).toEqual(parseWorkbookRange(combined.id, "A1:B4"));
  } finally { await session.close(); }
});

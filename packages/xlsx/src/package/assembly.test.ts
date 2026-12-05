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

it("opens a saved reconciliation rule on the file's sheet ID and applies it to the next period", async () => {
  /** @param id - Source identity. @param rows - Short source table. @returns Typed inputs in an ordinary worksheet. */
  function data(id: string, rows: (string | number)[][]): WorkbookSnapshot["sheets"][number] {
    return { id, name: id, cells: rows.flatMap((values, row) => values.map((value, column) => ({ row, column, input: { kind: "value", value } }))) };
  }
  const source = openXlsx("Period report", createXlsx({ ...seed, sheets: [
    data("Orders", [["Reference", "Expected"], ["0007", 15]]), data("Ledger", [["ID", "Reference", "Paid"], ["T1", "0007", 12.5]]),
    data("Next orders", [["Expected", "Reference"], [20, "0008"]]), data("Next ledger", [["Paid", "ID", "Reference"], [15, "T2", "0008"]])
  ] }));
  const firstSession = await openWorkbook(source.snapshot, { appearance: source.appearance });
  const [orders, ledger] = firstSession.worksheets();
  let saved: Uint8Array;
  try {
    const candidate = firstSession.prepare({ operationId: "reconciliation-xlsx-first", baseRevision: firstSession.revision, commands: [{
      name: "reconcileTables", target: parseWorkbookRange(orders!.id, "A1:B2"), params: {
        ledger: { sheetId: ledger!.id, range: "A1:C2" }, primaryKey: "A", primaryAmount: "B", ledgerId: "A", ledgerKey: "B", ledgerAmount: "C",
        decimals: 3, name: "Previous result"
      }
    }] });
    await firstSession.commit(candidate.id);
    saved = source.write(firstSession.snapshot());
  } finally { await firstSession.close(); }

  const reopened = openXlsx("Period report", saved);
  expect(reopened.write(reopened.snapshot)).toEqual(saved);
  const previous = reopened.snapshot.sheets.find(({ name }) => name === "Previous result")!;
  expect(previous.reconciliationRule).toMatchObject({ primaryKey: { offset: 0, title: "Reference" },
    ledgerAmount: { offset: 2, title: "Paid" }, decimals: 3 });
  const session = await openWorkbook(reopened.snapshot, { appearance: reopened.appearance });
  try {
    const [nextOrders, nextLedger] = ["Next orders", "Next ledger"].map(name => session.worksheets().find(sheet => sheet.name === name)!);
    const target = parseWorkbookRange(nextOrders!.id, "A1:B2");
    const params = { ruleSheetId: previous.id, ledger: { sheetId: nextLedger!.id, range: "A1:C2" }, name: "Current result" };
    expect(session.previewTableAssembly(target, { kind: "reconcileTables", options: params }).reconciliation?.totals)
      .toEqual([{ currency: null, expected: 20, matched: 15, difference: 5, unmatched: 0 }]);
    const candidate = session.prepare({ operationId: "reconciliation-xlsx-next", baseRevision: session.revision,
      commands: [{ name: "reconcileTables", target, params }] });
    await session.commit(candidate.id);
    const final = openXlsx("Period report", reopened.write(session.snapshot()));
    const current = final.snapshot.sheets.find(({ name }) => name === "Current result");
    expect(current?.reconciliationRule).toMatchObject({ primaryKey: { title: "Reference", offset: 1 }, ledgerAmount: { title: "Paid", offset: 0 }, decimals: 3 });
    expect(final.snapshot.sheets.find(({ name }) => name === "Previous result")?.reconciliationRule).toEqual(previous.reconciliationRule);
    expect(current?.cells).toContainEqual({ row: 1, column: 0, input: { kind: "value", value: "0008" } });
  } finally { await session.close(); }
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

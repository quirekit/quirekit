import { expect, it } from "vitest";
import { openWorkbook, openWorkbookJournal, parseWorkbookRange,
  type WorkbookCommandCall, type WorkbookJournalEntry, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../calculation";

const first = parseWorkbookRange("orders", "A1:D3");
const report = { sheetId: "review", row: 0, column: 0 };
const checkpoint: WorkbookSnapshot = {
  version: 1, revision: 0, id: "calculated-columns", name: "Calculated columns",
  structuredTables: [{ id: "sales", name: "Sales", range: first, header: true, totals: false, showFilter: true,
    columns: ["Order", "Amount", "Total", "Charge"], calculatedColumns: [
      { column: 2, formula: "=[@Amount]*2" }, { column: 3, formula: "=B2*Rates!$B$1" }
    ] }],
  sheets: [
    { id: "orders", name: "Orders", cells: [
      ...["Order", "Amount", "Total", "Charge"].map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })),
      { row: 1, column: 1, input: { kind: "value", value: 10 } },
      { row: 1, column: 2, input: { kind: "formula", formula: "=[@Amount]*2" } },
      { row: 1, column: 3, input: { kind: "formula", formula: "=B2*Rates!$B$1" } },
      { row: 2, column: 1, input: { kind: "value", value: 5 } },
      { row: 2, column: 2, input: { kind: "value", value: 99 } },
      { row: 5, column: 3, input: { kind: "value", value: 55 } }
    ], formats: [{ row: 3, column: 2, format: { bold: true } }] },
    { id: "review", name: "Review", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=SUM(Sales[Total])" } }] },
    { id: "rates", name: "Rates", cells: [{ row: 0, column: 1, input: { kind: "value", value: 4 } }] }
  ]
};

it("fills just the newly included empty calculated cells in one reversible, shareable edit", async () => {
  let tableGrant = true;
  const log: WorkbookJournalEntry[] = [];
  const options = { calculation: openUniverWorkbookCalculation };
  const journal = await openWorkbookJournal(checkpoint, { ...options,
    authorizeWrite: ranges => tableGrant || ranges.every(range => range.startRow >= 3),
    persist(entry) { log.push(entry); return undefined; } });
  const replica = await openWorkbookJournal(checkpoint, options);
  const book = journal.session;
  /** @param operationId - Candidate identity. @returns The pending paste and generated formulas. */
  const prepare = (operationId: string) => book.prepare({ operationId, baseRevision: book.revision, commands: [{
    name: "pasteCells", target: parseWorkbookRange("orders", "B4:C6"), params: { expandTable: true, cells: [
      [{ kind: "value", value: 6 }, null], [null, null], [{ kind: "value", value: 8 }, { kind: "value", value: 777 }]
    ] }
  }] });
  try {
    const rejected = prepare("approval-revoked");
    tableGrant = false;
    await expect(book.commit(rejected.id)).rejects.toThrow(/write permission/iu);
    expect(book.revision).toBe(0);
    expect(log).toHaveLength(0);
    tableGrant = true;
    const candidate = prepare("append-calculated-rows");
    expect(candidate.changedCells).toBe(7);
    expect(book.readCell(report).result).toMatchObject({ value: 119 });
    await book.commit(candidate.id);
    expect(book.snapshot().structuredTables?.[0]?.range).toEqual(parseWorkbookRange("orders", "A1:D6"));
    expect(book.readCell(report).result).toMatchObject({ value: 908 });
    expect(book.readCell({ sheetId: "orders", row: 3, column: 3 })).toMatchObject({ input: { formula: "=B4*Rates!$B$1" }, result: { value: 24 } });
    expect(book.readCell({ sheetId: "orders", row: 4, column: 2 }).input).toMatchObject({ formula: "=[@Amount]*2" });
    expect(book.readCell({ sheetId: "orders", row: 5, column: 3 }).result).toMatchObject({ value: 55 });
    expect(book.snapshot().sheets[0]?.formats?.[0]).toMatchObject({ row: 3, column: 2, format: { bold: true } });
    await replica.replay(log[0]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    await book.undo("undo-calculated-rows");
    await replica.replay(log[1]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    expect(book.readCell(report).result).toMatchObject({ value: 119 });
    expect(book.readCell({ sheetId: "orders", row: 3, column: 3 }).input).toBeNull();
    await book.redo("redo-calculated-rows");
    expect(book.readCell(report).result).toMatchObject({ value: 908 });
  } finally { await Promise.all([book.close(), replica.session.close()]); }
});

it("keeps the formula declaration in step with renamed columns, sheet references and a resized table", async () => {
  const book = await openWorkbook(checkpoint, { calculation: openUniverWorkbookCalculation });
  /** @param operationId - Stable edit identity. @param command - Regular workbook edit. @returns Applied edit. */
  const apply = (operationId: string, command: WorkbookCommandCall) => book.commit(book.prepare({
    operationId, baseRevision: book.revision, commands: [command]
  }).id);
  try {
    await apply("heading", { name: "setCells", target: parseWorkbookRange("orders", "B1"), params: { value: "Net [USD]" } });
    await apply("rate-sheet", { name: "renameWorksheet", target: parseWorkbookRange("rates", "A1"), params: { name: "New Rates" } });
    await apply("shift-rate", { name: "insertRows", target: parseWorkbookRange("rates", "A1"), params: {} });
    await apply("set-table", { name: "setStructuredTable", target: parseWorkbookRange("orders", "A1:D4"), params: { id: "sales", name: "Sales2026" } });
    expect(book.snapshot().structuredTables?.[0]?.calculatedColumns).toEqual([
      { column: 2, formula: "=[@[Net '[USD']]]*2" }, { column: 3, formula: "=B2*'New Rates'!$B$2" }
    ]);
    await apply("new-amount", { name: "setCells", target: parseWorkbookRange("orders", "B4"), params: { value: 7 } });
    expect(book.readCell({ sheetId: "orders", row: 3, column: 3 })).toMatchObject({ input: { formula: "=B4*'New Rates'!$B$2" }, result: { value: 28 } });
    expect(book.readCell(report).result).toMatchObject({ value: 133 });
    expect(book.readCell({ sheetId: "orders", row: 2, column: 2 }).input).toEqual({ kind: "value", value: 99 });
  } finally { await book.close(); }
});

it("manages calculated columns with one journal edit and keeps existing exceptions by default", async () => {
  const initial: WorkbookSnapshot = {
    ...checkpoint,
    structuredTables: [{ ...checkpoint.structuredTables![0]!, range: parseWorkbookRange("orders", "A1:D5"),
      calculatedColumns: [{ column: 2, formula: "=[[#This Row],[Amount]]*2" }] }],
    sheets: [{ ...checkpoint.sheets[0]!, cells: checkpoint.sheets[0]!.cells.map(cell =>
      cell.row === 1 && cell.column === 2 ? { ...cell, input: { kind: "formula" as const, formula: "=Sales[[#This Row],[Amount]]*2" } } : cell
    ).concat({ row: 4, column: 2, input: { kind: "formula", formula: "=B5+10" } }) }, ...checkpoint.sheets.slice(1)]
  };
  let writable = true;
  const log: WorkbookJournalEntry[] = [];
  const options = { calculation: openUniverWorkbookCalculation };
  const journal = await openWorkbookJournal(initial, { ...options,
    authorizeWrite: ranges => writable || ranges.every(range => range.endRow < 2),
    persist(entry) { log.push(entry); return undefined; } });
  const peer = await openWorkbookJournal(initial, options);
  const book = journal.session;
  const target = parseWorkbookRange("orders", "C1");
  /** @param operationId - Edit identity. @param params - Changes to the column formulas. @returns Prepared table edit. */
  const prepare = (operationId: string, params: unknown) => book.prepare({ operationId, baseRevision: book.revision,
    commands: [{ name: "setStructuredTableCalculatedColumns", target, params }] });
  /** @param row - Zero-based row. @param column - Zero-based column. @returns The published cell input. */
  const input = (row: number, column: number) => book.readCell({ sheetId: "orders", row, column }).input;
  const params = { id: "sales", columns: [{ column: "C", formula: "=[@Amount]*3" }, { column: "D", formula: "=B2*Rates!$B$1" }] };
  try {
    const denied = prepare("denied-column-settings", params);
    writable = false;
    await expect(book.commit(denied.id)).rejects.toThrow(/write permission/iu);
    expect(book.revision).toBe(0);
    writable = true;

    const edited = prepare("calculated-column-settings", params);
    expect(input(1, 2)).toMatchObject({ formula: "=Sales[[#This Row],[Amount]]*2" });
    await book.commit(edited.id);
    expect(input(1, 2)).toMatchObject({ formula: "=[@Amount]*3" });
    expect(input(2, 2)).toEqual({ kind: "value", value: 99 });
    expect(input(3, 2)).toBeNull();
    expect(input(4, 2)).toMatchObject({ formula: "=B5+10" });
    expect(input(2, 3)).toMatchObject({ formula: "=B3*Rates!$B$1" });
    expect(book.readCell(report).result).toMatchObject({ value: 139 });
    await peer.replay(log[0]!);
    expect(peer.session.snapshot()).toEqual(book.snapshot());

    await book.commit(prepare("overwrite-column", { id: "sales", columns: [
      { column: "C", formula: "=[@Amount]*3", replaceExisting: true }
    ] }).id);
    expect(input(2, 2)).toMatchObject({ formula: "=[@Amount]*3" });
    expect(input(3, 2)).toMatchObject({ formula: "=[@Amount]*3" });
    await book.undo("undo-column-overwrite");
    expect(input(2, 2)).toEqual({ kind: "value", value: 99 });
    expect(input(3, 2)).toBeNull();

    const removed = prepare("remove-column-settings", { id: "sales", columns: [{ column: "C", formula: null }] });
    expect(removed.changedCells).toBe(0);
    await book.commit(removed.id);
    /** @returns The current table definition at the original header. */
    const table = () => book.structuredTableAt({ sheetId: "orders", row: 0, column: 2 });
    expect(table()?.calculatedColumns).toEqual([{ column: 3, formula: "=B2*Rates!$B$1" }]);
    expect(input(1, 2)).toMatchObject({ formula: "=[@Amount]*3" });
    await book.undo("undo-column-removal");
    expect(table()?.calculatedColumns).toHaveLength(2);
    await book.redo("redo-column-removal");
    await book.commit(book.prepare({ operationId: "append-after-removal", baseRevision: book.revision,
      commands: [{ name: "setCells", target: parseWorkbookRange("orders", "B6:B7"), params: { expandTable: true,
        cells: [[{ kind: "value", value: 7 }], [{ kind: "value", value: 8 }]] } }] }).id);
    expect(input(5, 2)).toBeNull();
    expect(input(5, 3)).toMatchObject({ value: 55 });
    expect(input(6, 3)).toMatchObject({ formula: "=B7*Rates!$B$1" });
    for (const entry of log.slice(1)) await peer.replay(entry);
    expect(peer.session.snapshot()).toEqual(book.snapshot());
  } finally { await Promise.all([book.close(), peer.session.close()]); }
});

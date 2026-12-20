import { expect, it, vi } from "vitest";
import { openWorkbook, type WorkbookSnapshot, type WorkbookStoredCell } from "@quirekit/workbook";
import { createUniverRowCalculation } from "../../index";

/** @param count - Independent source rows. @returns Cross-sheet dependencies, totals and balances. */
function ledger(count: number): WorkbookSnapshot {
  const detail: WorkbookStoredCell[] = [], rate: WorkbookStoredCell[] = [];
  for (let row = 1; row <= count; row++) {
    const r = row + 1;
    detail.push({ row, column: 0, input: { kind: "value", value: row } },
      { row, column: 1, input: { kind: "formula", formula: `=A${r}*'税率'!$A${r}` } },
      { row, column: 2, input: { kind: "formula", formula: `=A${r}-B${r}` } });
    rate.push({ row, column: 0, input: { kind: "value", value: 0.1 } });
  }
  return { version: 1, revision: 0, id: "book", name: "Ledger", sheets: [
    { id: "orders", name: "明细", cells: detail }, { id: "rates", name: "税率", cells: rate }
  ] };
}

it("bounds native solves, recomputes both sheets at the edited row and undoes once", async () => {
  const progress = vi.fn();
  const book = await openWorkbook(ledger(2100), { calculation: createUniverRowCalculation({ progress }), isEditable: () => true });
  const cell = { sheetId: "orders", row: 2100, column: 2 };
  try {
    expect(book.transformNumbers).toBeUndefined();
    expect(progress.mock.calls.length).toBeGreaterThan(1);
    expect(progress).toHaveBeenLastCalledWith(4200, 4200);
    expect(book.readCell(cell).result).toEqual({ status: "value", value: 1890 });
    const target = { sheetId: "rates", startRow: 2100, endRow: 2100, startColumn: 0, endColumn: 0 };
    const prepared = await book.prepare({ operationId: "tax", baseRevision: 0, commands: [
      { name: "setCells", target, params: { cells: [[{ kind: "value", value: 0.2 }]] } }
    ] });
    await book.commit(prepared.id);
    expect(book.readCell(cell).result).toEqual({ status: "value", value: 1680 });
    expect(book.readCell({ ...cell, row: 10 }).result).toEqual({ status: "value", value: 9 });
    await book.undo("undo-tax");
    expect(book.readCell(cell).result).toEqual({ status: "value", value: 1890 });
  } finally { await book.close(); }
}, 15000);

it("recomputes rounded tax and row totals at the original addresses on both sides of a batch boundary", async () => {
  const sample = ledger(2100);
  const source = sample.sheets[0]!;
  const cells: WorkbookStoredCell[] = [];
  for (let row = 1; row <= 2100; row++) {
    const r = row + 1;
    cells.push({ row, column: 0, input: { kind: "value", value: 16.25 } },
      { row, column: 1, input: { kind: "formula", formula: `=ROUND(A${r}*'税率'!$A${r},2)` } },
      { row, column: 2, input: { kind: "formula", formula: `=ROUND(SUM(A${r}:B${r}),2)` } },
      { row, column: 3, input: { kind: "formula", formula: `=SUM('明细'!A${r}:B${r})` } });
  }
  const book = await openWorkbook({ ...sample, sheets: [{ ...source, cells }, sample.sheets[1]!] },
    { calculation: createUniverRowCalculation(), isEditable: () => true });
  const target = { sheetId: "rates", startRow: 2100, endRow: 2100, startColumn: 0, endColumn: 0 };
  /** @param row - Source row. @param column - Source column. @returns Settled result from the edited revision. */
  const read = (row: number, column: number) => book.readCell({ sheetId: source.id, row, column }).result;
  try {
    expect(read(2100, 1)).toEqual({ status: "value", value: 1.63 });
    expect(read(2100, 2)).toEqual({ status: "value", value: 17.88 });
    expect(read(2100, 3)).toEqual({ status: "value", value: 17.88 });
    const edit = await book.prepare({ operationId: "rate", baseRevision: 0, commands: [
      { name: "setCells", target, params: { cells: [[{ kind: "value", value: 0.2 }]] } }
    ] });
    await book.commit(edit.id);
    expect(read(2100, 2)).toEqual({ status: "value", value: 19.5 });
    expect(read(1, 2)).toEqual({ status: "value", value: 17.88 });
    await book.undo("undo");
    expect(read(2100, 2)).toEqual({ status: "value", value: 17.88 });
  } finally { await book.close(); }
}, 15000);

it("retains the worksheet qualifier across both ends of a horizontal sum", async () => {
  const seed = ledger(1);
  const [source, rates] = seed.sheets;
  const cells: WorkbookStoredCell[] = [
    { row: 1, column: 0, input: { kind: "value", value: 300 } },
    { row: 1, column: 1, input: { kind: "value", value: 400 } },
    { row: 1, column: 2, input: { kind: "formula", formula: "=ROUND(SUM('税率'!A2:B2),2)" } },
    { row: 1, column: 3, input: { kind: "formula", formula: "=round( (A2 + B2) * '税率'!A2, -1 )" } }
  ];
  const other: WorkbookStoredCell[] = [...rates!.cells, { row: 1, column: 1, input: { kind: "value", value: 0.05 } }];
  const book = await createUniverRowCalculation()({ ...seed, sheets: [{ ...source!, cells }, { ...rates!, cells: other }] });
  try {
    expect(book.read({ sheetId: source!.id, row: 1, column: 2 })).toEqual({ status: "value", value: 0.15 });
    expect(book.read({ sheetId: source!.id, row: 1, column: 3 })).toEqual({ status: "value", value: 70 });
  } finally { await book.close(); }
});

it("cancels at a batch boundary without publishing partial results", async () => {
  const controller = new AbortController();
  const calculation = createUniverRowCalculation({ signal: controller.signal, progress: () => controller.abort() });
  await expect(calculation(ledger(2100))).rejects.toMatchObject({ name: "AbortError" });
});

it.each(["=A1*3", "=SUM(A1:A2)", "=Other!A2", "=[other.xlsx]Tab!A2", "=A2+INDIRECT(B2)", "=A2:Z2"])(
  "refuses formulas that are not proven row-local (%s)", async formula => {
    const sample = ledger(1);
    const cells = [...sample.sheets[0]!.cells, { row: 1, column: 3, input: { kind: "formula" as const, formula } }];
    await expect(createUniverRowCalculation()({ ...sample, sheets: [{ ...sample.sheets[0]!, cells }, sample.sheets[1]!] })).rejects.toThrow(/同一行/u);
  });

it("rejects a cross-row edit before discarding any settled native results", async () => {
  const adapter = createUniverRowCalculation();
  const initial = vi.fn(adapter.openInitialInputs!);
  const recover = vi.fn(adapter);
  const open = Object.assign(recover, { openInitialInputs: initial });
  const book = await openWorkbook(ledger(2), { calculation: open, yieldDuringOpen: async () => {}, isEditable: () => true });
  const target = { sheetId: "orders", startRow: 1, endRow: 1, startColumn: 1, endColumn: 1 };
  try {
    const prepared = await book.prepare({ operationId: "invalid", baseRevision: 0, commands: [
      { name: "setCells", target, params: { cells: [[{ kind: "formula", formula: "=A3+1" }]] } }
    ] });
    await expect(book.commit(prepared.id)).rejects.toThrow(/同一行/u);
    expect(initial).toHaveBeenCalledOnce();
    expect(recover).not.toHaveBeenCalled();
    expect(book.revision).toBe(0);
    expect(book.readCell({ sheetId: target.sheetId, row: 1, column: 2 }).result).toEqual({ status: "value", value: 0.9 });
  } finally { await book.close(); }
});

it("lets the host cancel while indexing rows before the first native solve", async () => {
  const abort = new DOMException("Cancelled", "AbortError");
  const run = vi.fn(async () => { throw new Error("Premature solve"); });
  const calculation = createUniverRowCalculation({ run });
  await expect(openWorkbook(ledger(6100), { calculation, yieldDuringOpen: async () => { throw abort; } })).rejects.toBe(abort);
  expect(run).not.toHaveBeenCalled();
});

it("rejects invalid references at the end of a later sheet before evaluating a single row", async () => {
  const seed = ledger(6100), last = seed.sheets[1]!;
  const invalid = { row: 6100, column: 1, input: { kind: "formula" as const, formula: "=A6100+1" } };
  const run = vi.fn();
  const yieldDuringOpen = vi.fn(async () => {});
  const calculation = createUniverRowCalculation({ run });
  await expect(openWorkbook({ ...seed, sheets: [seed.sheets[0]!, { ...last, cells: [...last.cells, invalid] }] },
    { calculation, yieldDuringOpen })).rejects.toThrow(/同一行/u);
  expect(yieldDuringOpen).toHaveBeenCalledOnce();
  expect(run).not.toHaveBeenCalled();
});

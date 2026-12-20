import { expect, it, vi } from "vitest";
import { openWorkbook, prepareWorkbookNumberPaste, type WorkbookSnapshot } from "../../index";

const seed: WorkbookSnapshot = { id: "ledger", name: "Sales", revision: 0, version: 1, sheets: [{
  id: "s", name: "Sales", cells: Array.from({ length: 9 }, (_, i) => ({
    row: Math.floor(i / 3), column: i % 3, input: { kind: "value" as const, value: 10 + i }
  }))
}] };
const target = { sheetId: "s", startRow: 1, startColumn: 1, endRow: 2, endColumn: 2 };
const request = { operationId: "paste", baseRevision: 0, operation: "paste" as const, target };

it("applies a matching local preview once and preserves positions outside its rectangle", async () => {
  const book = await openWorkbook(seed);
  const source = await prepareWorkbookNumberPaste("+1.5\t-.02\r\n3e2\t0\r\n");
  const changed = vi.fn();
  book.subscribe(changed);
  try {
    expect(Object.isFrozen(source)).toBe(true);
    expect(source).toMatchObject({ rows: 2, columns: 2, first: 1.5, last: 0 });
    expect(Object.keys(source).sort()).toEqual(["columns", "first", "id", "last", "rows"]);
    await expect(book.transformNumbers!({ ...request, operand: { ...source } })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(book.transformNumbers!({ ...request, operand: source, target: { ...target, endRow: 1, endColumn: 4 } }))
      .rejects.toMatchObject({ code: "invalid-input" });
    expect(changed).not.toHaveBeenCalled();
    const input = { ...request, operand: source };
    const receipt = await book.transformNumbers!(input);
    expect(receipt).toMatchObject({ revision: 1, numericRange: target, changedCells: 4 });
    expect(await book.transformNumbers!(input)).toBe(receipt);
    const other = await prepareWorkbookNumberPaste("1.5\t27\n3e2\t0");
    await expect(book.transformNumbers!({ ...request, operand: other })).rejects.toMatchObject({ code: "operation-conflict" });
    expect(changed).toHaveBeenCalledOnce();
    expect(book.snapshot().sheets[0]!.cells.map(({ input }) => input.kind === "value" && input.value))
      .toEqual([10, 11, 12, 13, 1.5, -0.02, 16, 300, 0]);
    await book.undo("undo");
    expect(book.historyPosition?.()).toBe(0);
    expect(book.snapshot().sheets[0]!.cells).toEqual(seed.sheets[0]!.cells);
    await book.redo("redo");
    expect(book.historyPosition?.()).toBe(receipt.revision);
    expect(book.readCell({ sheetId: "s", row: 2, column: 1 }).input).toEqual({ kind: "value", value: 300 });
  } finally { await book.close(); }
});

it("rejects ambiguous fields, unsafe precision, missing cells and inconsistent row widths without guessing", async () => {
  for (const text of ["", "\n", "1\t", "\t1", "1\n\n", "1\t2\n3", "1\n2\t3", "零", "1,200", "=2+3", " 4",
    "0042", "1.000000000000001", "1234567890123456", "Infinity", "1e309", "1e-9999", "1e+", '"45"', "2.5%", "0." + "0".repeat(63)]) {
    await expect(prepareWorkbookNumberPaste(text), text).rejects.toMatchObject({ code: "invalid-input" });
  }
  const single = await prepareWorkbookNumberPaste("1\r2\r-0\r");
  expect(single).toMatchObject({ rows: 3, columns: 1, first: 1, last: 0 });
  expect((await prepareWorkbookNumberPaste("0.00000000000000017")).last).toBe(1.7e-16);
});

it("bounds source text and dimensions and accepts cancellation during parsing", async () => {
  await expect(prepareWorkbookNumberPaste("1".repeat(16 * 1024 * 1024 + 1))).rejects.toMatchObject({ code: "resource-limit" });
  await expect(prepareWorkbookNumberPaste("1\t".repeat(16384) + "1")).rejects.toMatchObject({ code: "resource-limit" });
  const abort = new AbortController();
  const progress = vi.fn(() => abort.abort());
  await expect(prepareWorkbookNumberPaste("1\t2\n".repeat(30000), { signal: abort.signal, progress }))
    .rejects.toMatchObject({ name: "AbortError" });
  expect(progress).toHaveBeenCalledOnce();
  const full = "1\t2\t3\t4\t5\t6\t7\t8\t9\t10\n".repeat(100000);
  expect(await prepareWorkbookNumberPaste(full)).toMatchObject({ rows: 100000, columns: 10, first: 1, last: 10 });
  await expect(prepareWorkbookNumberPaste(full + "1")).rejects.toMatchObject({ code: "resource-limit" });
});

it("keeps previous edits, permissions and the history cursor on stale, denied or cancelled paste", async () => {
  const book = await openWorkbook(seed);
  try {
    const candidate = book.prepare({ baseRevision: 0, operationId: "first", commands: [
      { name: "setCells", target: { ...target, endColumn: 1, endRow: 1 }, params: { value: 55 } }
    ] });
    await book.commit(candidate.id);
    const operand = await prepareWorkbookNumberPaste("1\t2\n3\t4");
    await expect(book.transformNumbers!({ ...request, operand })).rejects.toMatchObject({ code: "stale-revision" });
    const active = { ...request, operand, baseRevision: 1 };
    const abort = new AbortController();
    await expect(book.transformNumbers!(active, { authorize: () => false })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(book.transformNumbers!(active, { signal: abort.signal, progress: () => abort.abort() }))
      .rejects.toMatchObject({ name: "AbortError" });
    expect(book.revision).toBe(1);
    expect(book.getReceipt(request.operationId)).toBeUndefined();
    await book.undo("restore");
    expect(book.snapshot().sheets[0]!.cells).toEqual(seed.sheets[0]!.cells);
  } finally { await book.close(); }
});

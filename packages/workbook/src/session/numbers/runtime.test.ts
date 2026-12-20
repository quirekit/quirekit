import { expect, it, vi } from "vitest";
import { openWorkbook, openWorkbookJournal, type WorkbookCalculationSource, type WorkbookSnapshot } from "../../index";

const target = { sheetId: "s", startRow: 0, endRow: 2499, startColumn: 0, endColumn: 9 };
const first = { sheetId: "s", row: 0, column: 0 };
const last = { sheetId: "s", row: 2499, column: 9 };
const edit = { baseRevision: 0, operationId: "batch", target, operation: "add" as const, operand: 7 };

/** @param length - Number of authored numeric cells. @returns A packed rectangular fixture or one with a missing endpoint. */
function ledger(length = 25000): WorkbookSnapshot {
  return { version: 1, revision: 0, id: "test", name: "Ledger", sheets: [{ id: "s", name: "Numbers",
    cells: Array.from({ length }, (_, i) => ({ row: Math.floor(i / 10), column: i % 10, input: { kind: "value", value: i } })) }] };
}

it("publishes one revision, preserves unrelated undo and replays by identity", async () => {
  const book = await openWorkbook(ledger());
  const changed = vi.fn();
  book.subscribe(changed);
  try {
    const initial = book.prepare({ operationId: "single", baseRevision: 0, commands: [{ name: "setCells",
      target: { ...target, endColumn: 0, endRow: 0 }, params: { cells: [[{ kind: "value", value: 40 }]] } }] });
    await book.commit(initial.id);
    const request = { ...edit, baseRevision: 1 };
    const progress = vi.fn(() => {
      expect(book.revision).toBe(1);
      expect(book.readCell(first).input).toEqual({ kind: "value", value: 40 });
    });
    const receipt = await book.transformNumbers!(request, { progress });
    expect(progress.mock.calls.length).toBeGreaterThan(1);
    expect(receipt).toMatchObject({ revision: 2, changedCells: 25000, numericRange: target });
    expect(await book.transformNumbers!(request)).toEqual(receipt);
    expect(book.getReceipt("batch")).toEqual(receipt);
    await expect(book.transformNumbers!({ ...request, operand: 1 })).rejects.toMatchObject({ code: "operation-conflict" });
    expect(changed).toHaveBeenCalledTimes(2);
    expect(book.readCell(first).input).toEqual({ kind: "value", value: 47 });
    expect(book.readCell(last).input).toEqual({ kind: "value", value: 25006 });
    await book.undo("reverse");
    expect(book.readCell(first).input).toEqual({ kind: "value", value: 40 });
    await book.undo("original");
    expect(book.readCell(first).input).toEqual({ kind: "value", value: 0 });
    await book.redo("original-again");
    await book.redo("again");
    expect(book.readCell(first).input).toEqual({ kind: "value", value: 47 });
  } finally { await book.close(); }
});

it("checks cancellation and the entire write scope across chunks and at publication", async () => {
  let allowed = true;
  const book = await openWorkbook(ledger(), { authorizeWrite: ranges => {
    expect(ranges).toEqual([target]);
    return allowed;
  } });
  const abort = new AbortController();
  const changed = vi.fn();
  book.subscribe(changed);
  try {
    await expect(book.transformNumbers!(edit, { signal: abort.signal, progress: () => abort.abort() })).rejects.toMatchObject({ name: "AbortError" });
    await expect(book.transformNumbers!(edit, { progress: (done, total) => { if (done === total) allowed = false; } })).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.readCell(first).input).toEqual({ kind: "value", value: 0 });
    expect(book.history().undo).toBe(false);
    expect(changed).not.toHaveBeenCalled();
    allowed = true;
    await book.transformNumbers!(edit);
    allowed = false;
    await expect(book.undo("undo")).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.history().undo).toBe(true);
    expect(book.revision).toBe(1);
    allowed = true;
    await book.undo("undo");
    expect(book.revision).toBe(2);
  } finally { await book.close(); }
});

it("rejects missing values, overflow, stale revisions and excess area without touching an input", async () => {
  const book = await openWorkbook(ledger(24999));
  try {
    await expect(book.transformNumbers!(edit)).rejects.toThrow(/数值/u);
    await expect(book.transformNumbers!({ ...edit, operation: "multiply", operand: Number.MAX_VALUE })).rejects.toThrow(/数值/u);
    await expect(book.transformNumbers!({ ...edit, baseRevision: 1 })).rejects.toMatchObject({ code: "stale-revision" });
    await expect(book.transformNumbers!({ ...edit, target: { ...target, endRow: 100000 } })).rejects.toMatchObject({ code: "resource-limit" });
    expect(book.revision).toBe(0);
    expect(book.getReceipt("batch")).toBeUndefined();
    expect(book.readCell(first).input).toEqual({ kind: "value", value: 0 });
  } finally { await book.close(); }
});

it("does not expose a local packed edit through a journal even when it has no persistence hook", async () => {
  const { session } = await openWorkbookJournal(ledger(10));
  try { expect(session.transformNumbers).toBeUndefined(); }
  finally { await session.close(); }
});

it("revokes late calculation reads on cancellation and permission loss before atomically retrying", async () => {
  const original = ledger(40000);
  const visits: number[] = [];
  const candidates: WorkbookCalculationSource[] = [];
  const sample: WorkbookSnapshot = { ...original, sheets: [...original.sheets, {
    id: "hidden", name: "Other", visibility: "hidden", cells: [{ row: 1, column: 2, input: { kind: "value", value: 99 } }]
  }] };
  const openFromInputs = async (source: WorkbookCalculationSource) => {
    const values: number[] = [];
    if (source.revision) {
      candidates.push(source);
      for (const sheet of source.sheets) await source.visitInputsInBatches!(sheet.id, (_row, _column, input) => {
        if (input.kind === "value") values.push(Number(input.value));
      });
      visits.push(values.length, values[0]!, values[24999]!, values[25000]!, values[40000]!);
    }
    return { translate: (formula: string) => formula, close: vi.fn(), apply: vi.fn(), read: () => ({ status: "unavailable" as const }) };
  };
  let allowed = true;
  const calculation = Object.assign(async (): Promise<never> => { throw new Error("unexpected snapshot"); }, { openFromInputs });
  const book = await openWorkbook(sample, { calculation, authorizeWrite: () => allowed });
  const published = vi.fn();
  book.subscribe(published);
  const abort = new AbortController(), counts: number[] = [];
  try {
    const progress = vi.fn();
    await expect(book.transformNumbers!(edit, { progress, signal: abort.signal, calculationProgress: count => {
      counts.push(count);
      expect(book.revision).toBe(0);
      expect(book.readCell(first).input).toEqual({ kind: "value", value: 0 });
      if (count > 25000) abort.abort();
    } })).rejects.toMatchObject({ name: "AbortError" });
    expect(progress).toHaveBeenLastCalledWith(25000, 25000);
    expect(counts).toEqual([16384, 32768]);
    await expect(book.transformNumbers!(edit, { calculationProgress: () => { allowed = false; } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    allowed = true;
    for (const source of candidates) {
      await expect(source.visitInputsInBatches!("s", vi.fn())).rejects.toMatchObject({ code: "stale-revision" });
      expect(() => source.visitInputs("s", vi.fn())).toThrow(/expired/u);
    }
    expect(published).not.toHaveBeenCalled();
    expect(book.history().undo).toBe(false);
    expect(book.getReceipt(edit.operationId)).toBeUndefined();
    expect(book.readCell(last).input).toEqual({ kind: "value", value: 24999 });
    expect((await book.transformNumbers!(edit)).revision).toBe(1);
    await book.undo("undo");
    await book.redo("redo");
    expect(visits).toEqual([40001, 7, 25006, 25000, 99, 40001, 0, 24999, 25000, 99, 40001, 7, 25006, 25000, 99]);
    expect(published).toHaveBeenCalledTimes(3);
    await expect(candidates.at(-1)!.visitInputsInBatches!("s", vi.fn())).rejects.toMatchObject({ code: "stale-revision" });
  } finally { await book.close(); }
});

it("drops a failed or unauthorized calculation and keeps the original projection and undo position", async () => {
  const sample = ledger(10);
  let fail = false, allowed = true, revoke = false;
  const openFromInputs = vi.fn(async (source: import("../../index").WorkbookCalculationSource) => {
    let start = -1;
    source.visitInputs("s", (row, column, input) => {
      if (!row && !column && input.kind === "value") start = Number(input.value);
    });
    if (fail) throw new Error("recalculation failed");
    if (revoke) allowed = false;
    return { translate: (formula: string) => formula, close: vi.fn(), apply: async () => {},
      read: () => ({ status: "value" as const, value: start }) };
  });
  const calculation = Object.assign(async (): Promise<never> => { throw new Error("unexpected snapshot"); }, { openFromInputs });
  const book = await openWorkbook(sample, { calculation });
  const single = { ...edit, target: { ...target, endRow: 0 } };
  try {
    fail = true;
    await expect(book.transformNumbers!(single)).rejects.toMatchObject({ code: "calculation-failed" });
    fail = false;
    revoke = true;
    await expect(book.transformNumbers!(single, { authorize: () => allowed })).rejects.toMatchObject({ code: "permission-denied" });
    expect((await openFromInputs.mock.results[2]!.value).close).toHaveBeenCalledOnce();
    expect((await openFromInputs.mock.results[0]!.value).close).not.toHaveBeenCalled();
    expect(book.readCell(first).input).toEqual({ kind: "value", value: 0 });
    expect(book.revision).toBe(0);
    expect(book.history().undo).toBe(false);
    expect(() => openFromInputs.mock.calls[2]![0].visitInputs("s", vi.fn())).toThrow(/expired/u);
  } finally { await book.close(); }
});

import { expect, it, vi } from "vitest";
import { openWorkbook, type WorkbookCalculation, type WorkbookCalculationSource, type WorkbookSnapshot } from "../../index";

/** @returns A packed row group followed by a sparse sheet, both in the same opening revision. */
function ledger(): WorkbookSnapshot {
  return { id: "l", name: "Ledger", revision: 0, version: 1, sheets: [
    { id: "a", name: "First", cells: Array.from({ length: 40000 }, (_, i) =>
      ({ row: Math.floor(i / 10), column: i % 10, input: { kind: "value", value: i } })) },
    { id: "b", name: "Second", cells: [{ row: 18, column: 3, input: { kind: "value", value: "end" } }] }
  ] };
}

/** @param openFromInputs - Called only with the temporary calculation source.
 * @returns Stub factory with no detached-checkpoint fallback. */
function engine(openFromInputs: (source: WorkbookCalculationSource) => Promise<WorkbookCalculation>) {
  return Object.assign(async (): Promise<WorkbookCalculation> => { throw new Error("Unexpected snapshot"); }, { openFromInputs });
}

it("yields while reading one large sheet and expires both input readers after opening", async () => {
  const intervals: number[] = [];
  let retained: WorkbookCalculationSource | undefined;
  let seen = 0;
  const calculation = engine(async source => {
    retained = source;
    for (const sheet of source.sheets) await source.visitInputsInBatches!(sheet.id, (row, column, input) => {
      if (input.kind !== "value" || (sheet.id === "a" ? row * 10 + column !== seen || input.value !== seen : input.value !== "end")) {
        throw new Error("An input changed during transfer.");
      }
      seen++;
    });
    return { read: () => ({ status: "unavailable" }), apply: vi.fn(), close: vi.fn(), translate: formula => formula };
  });
  const book = await openWorkbook(ledger(), { calculation, yieldDuringOpen: async () => { intervals.push(seen); } });
  try {
    expect(intervals).toEqual([16384, 32768]);
    expect(seen).toBe(40001);
    expect(() => retained!.visitInputs("a", vi.fn())).toThrow(expect.objectContaining({ code: "stale-revision" }));
    await expect(retained!.visitInputsInBatches!("a", vi.fn())).rejects.toMatchObject({ code: "stale-revision" });
  } finally { await book.close(); }
});

it("propagates cancellation before reading another input and invalidates the opening source", async () => {
  let retained: WorkbookCalculationSource | undefined;
  let count = 0;
  const calculation = engine(async source => {
    retained = source;
    await source.visitInputsInBatches!("a", () => { count++; });
    throw new Error("Unexpected completion");
  });
  const abort = new DOMException("Cancelled", "AbortError");
  await expect(openWorkbook(ledger(), { calculation, yieldDuringOpen: async () => { throw abort; } })).rejects.toBe(abort);
  expect(count).toBe(16384);
  await expect(retained!.visitInputsInBatches!("b", vi.fn())).rejects.toMatchObject({ code: "stale-revision" });
});

it("invalidates a suspended read if the adapter returns without awaiting it", async () => {
  let resume!: () => void;
  const promise = new Promise<void>(resolve => { resume = resolve; });
  let pass: Promise<void> | undefined;
  let count = 0;
  const calculation = engine(async source => {
    pass = source.visitInputsInBatches!("a", () => { count++; });
    return { read: () => ({ status: "unavailable" }), apply: vi.fn(), close: vi.fn(), translate: formula => formula };
  });
  const book = await openWorkbook(ledger(), { calculation, yieldDuringOpen: () => promise });
  try {
    resume();
    await expect(pass).rejects.toMatchObject({ code: "stale-revision" });
    expect(count).toBe(16384);
  } finally { await book.close(); }
});

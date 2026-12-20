import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCalculation, type WorkbookCalculationFactory, type WorkbookSnapshot } from "../../index";

const source: WorkbookSnapshot = { version: 1, id: "arrays", name: "Orders", revision: 0, sheets: [
  { id: "orders", name: "Orders", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=SEQUENCE(2)" } }] }
] };
const a2 = { sheetId: "orders", row: 1, column: 0 };

/** @param diverge - Simulate a volatile output when the inverse patch is applied.
 * @param refuse - Reject the first attempt to build the recorded candidate.
 * @returns A live array projection, its authored session and the exact replacement attempts. */
async function openArray(diverge: boolean, refuse = false) {
  let token = {}, value = 2;
  const applied = vi.fn();
  const live: WorkbookCalculation = {
    resultIdentity: () => token,
    read: () => ({ status: "value", value: 1 }),
    spills: () => [{ range: parseWorkbookRange("orders", "A1:A2"), values: [{ status: "value", value }] }],
    translate: expression => expression,
    close: vi.fn(),
    async apply(changes) {
      applied(changes);
      if (diverge && !changes[0]!.after) { token = {}; value = 19; }
    }
  };
  const attempts: WorkbookSnapshot[] = [];
  const factory: WorkbookCalculationFactory = Object.assign(async (snapshot: WorkbookSnapshot) => {
    attempts.push(snapshot);
    if (refuse && attempts.length === 1) throw new Error("Capacity");
    value = 2;
    return { ...live, close: vi.fn() };
  }, { openFromInputs: async () => live });
  const book = await openWorkbook(source, { calculation: factory });
  const next = book.prepare({ baseRevision: 0, operationId: "write", commands: [
    { name: "setCells", target: parseWorkbookRange("orders", "D1"), params: { value: 42 } }
  ] });
  await book.commit(next.id);
  return { book, attempts, applied, live };
}

it("keeps the live dependency graph across local history when all array and scalar results stay identical", async () => {
  const { book, attempts, applied, live } = await openArray(false);
  try {
    await book.undo("undo");
    expect(book.readCell(a2).result).toEqual({ status: "value", value: 2 });
    await book.redo("redo");
    expect(book.readCell({ ...a2, row: 0, column: 3 }).result).toEqual({ status: "value", value: 42 });
    expect(attempts).toHaveLength(0);
    expect(applied).toHaveBeenCalledTimes(3);
    expect(live.close).not.toHaveBeenCalled();
  } finally { await book.close(); }
  expect(live.close).toHaveBeenCalledOnce();
});

it.each([false, true])("uses the recorded output if a volatile inverse diverges, including retry after a refusal (%s)", async refuse => {
  const { book, attempts, applied, live } = await openArray(true, refuse);
  try {
    if (refuse) {
      await expect(book.undo("undo")).rejects.toMatchObject({ code: "calculation-failed" });
      expect(book.revision).toBe(1);
      expect(book.history()).toEqual({ undo: true, redo: false });
      expect(book.readCell({ ...a2, row: 0, column: 3 }).result).toEqual({ status: "value", value: 42 });
      expect(attempts[1]?.revision).toBe(1);
    }
    await book.undo("undo");
    expect(applied).toHaveBeenCalledTimes(refuse ? 3 : 2);
    expect(live.close).toHaveBeenCalledOnce();
    const exact = attempts.at(-1)!;
    expect(exact.revision).toBe(2);
    expect(exact.sheets[0]!.cells).toHaveLength(1);
    expect(exact.formulaResults?.[0]?.spill?.values).toEqual([{ status: "value", value: 2 }]);
    expect(book.readCell(a2).result).toEqual({ status: "value", value: 2 });
    expect(book.history()).toEqual({ undo: false, redo: true });
  } finally { await book.close(); }
});

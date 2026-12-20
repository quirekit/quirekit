import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCalculation, type WorkbookCalculationFactory, type WorkbookSnapshot } from "../../index";

const seed: WorkbookSnapshot = { version: 1, id: "calc", name: "Orders", revision: 0, sheets: [
  { id: "orders", name: "Orders", cells: [{ row: 0, column: 0, input: { kind: "value", value: 2 } }] }
] };

it("replaces a specialized projection on the complete next revision only after it succeeds", async () => {
  const engine = { apply: vi.fn(), read: () => ({ status: "unavailable" as const }), translate: (formula: string) => formula, close: vi.fn() };
  const original: WorkbookCalculation = {
    ...engine, requiresRebuild: changes => changes.some(change => change.after?.kind === "formula")
  };
  let fail = true;
  const replacement = { ...engine, close: vi.fn(), read: () => ({ status: "value" as const, value: 6 }) };
  const calculation: WorkbookCalculationFactory = Object.assign(async (snapshot: WorkbookSnapshot) => {
    expect(snapshot.revision).toBe(2);
    expect(snapshot.sheets[0]!.cells.map(cell => cell.input)).toEqual([
      { kind: "value", value: 3 }, { kind: "formula", formula: "=A1*2" }
    ]);
    if (fail) throw new Error("No capacity");
    return replacement;
  }, { openFromInputs: async () => original });
  const book = await openWorkbook(seed, { calculation });
  try {
    await book.commit(book.prepare({ baseRevision: 0, operationId: "value", commands: [
      { name: "setCells", target: parseWorkbookRange("orders", "A1"), params: { value: 3 } }
    ] }).id);
    expect(engine.apply).toHaveBeenCalledTimes(1);
    for (const operationId of ["refused", "retry"]) {
      const next = book.prepare({ baseRevision: 1, operationId, commands: [
        { name: "setCells", target: parseWorkbookRange("orders", "B1"), params: { formula: "=A1*2" } }
      ] });
      if (!fail) await book.commit(next.id);
      else {
        await expect(book.commit(next.id)).rejects.toMatchObject({ code: "calculation-failed" });
        expect(book.revision).toBe(1);
        expect(original.close).not.toHaveBeenCalled();
        fail = false;
      }
    }
    expect(book.readCell({ sheetId: "orders", row: 0, column: 1 }).result).toEqual({ status: "value", value: 6 });
    expect(original.close).toHaveBeenCalledOnce();
    expect(engine.apply).toHaveBeenCalledOnce();
  } finally { await book.close(); }
  expect(replacement.close).toHaveBeenCalledOnce();
});

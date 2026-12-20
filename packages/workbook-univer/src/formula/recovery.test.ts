import { openWorkbookJournal, parseWorkbookRange, type WorkbookCalculationFactory,
  type WorkbookJournalEntry, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const source: WorkbookSnapshot = { version: 1, id: "orders", name: "订单与回款", revision: 0, sheets: [
  { id: "orders", name: "订单", cells: [{ row: 1, column: 1, input: { kind: "value", value: 100 } }] },
  { id: "payments", name: "回款", cells: [{ row: 4, column: 2, input: { kind: "value", value: 30 } }] },
  { id: "report", name: "汇总", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "='订单'!B2-'回款'!C5" } }] }
] };
const balance = { sheetId: "report", row: 0, column: 0 };

it("recovers the last confirmed cross-sheet balance even if the partially updated solver fails to close", async () => {
  let fault: "partial" | "revoke" | "abort" | "storage" | undefined;
  let writable = true;
  const controller = new AbortController();
  const abort = new Error("Edit cancelled");
  const entries: WorkbookJournalEntry[] = [];
  const calculation: WorkbookCalculationFactory = async (snapshot, appearance) => {
    const engine = await openUniverWorkbookCalculation(snapshot, appearance);
    return {
      ...engine,
      async apply(changes, rules) {
        // Fail after the first worksheet changed, or after both changed but before publication.
        if (fault === "partial") {
          await engine.apply(changes.slice(0, 1), rules);
          throw new Error("Interrupted between sheets");
        }
        await engine.apply(changes, rules);
        if (fault === "revoke") writable = false;
        if (fault === "abort") controller.abort(abort);
      },
      close() {
        engine.close();
        if (fault === "partial") throw new Error("Solver cleanup failed");
      }
    };
  };
  const { session: book } = await openWorkbookJournal(source, {
    calculation, authorizeWrite: () => writable,
    persist(entry) {
      if (fault === "storage") throw new Error("Storage full");
      entries.push(entry);
    }
  });
  const replica = await openWorkbookJournal(source, { calculation: openUniverWorkbookCalculation });
  const observed: number[] = [];
  book.subscribe(event => observed.push(event.receipt.revision));
  try {
    const original = book.snapshot();
    const candidate = book.prepare({ baseRevision: 0, operationId: "adjust", commands: [
      { name: "setCells", target: parseWorkbookRange("orders", "B2"), params: { value: 150 } },
      { name: "setCells", target: parseWorkbookRange("payments", "C5"), params: { value: 60 } }
    ] });
    for (fault of ["partial", "revoke", "abort", "storage"] as const) {
      const request = book.commit(candidate.id, { signal: fault === "abort" ? controller.signal : undefined });
      if (fault === "partial") await expect(request).rejects.toMatchObject({ code: "calculation-failed", cause: { message: "Interrupted between sheets" } });
      else if (fault === "revoke") await expect(request).rejects.toMatchObject({ code: "permission-denied" });
      else if (fault === "abort") await expect(request).rejects.toBe(abort);
      else await expect(request).rejects.toThrow("Storage full");
      writable = true;
      expect(book.snapshot()).toEqual(original);
      expect(book.readCell(balance).result).toMatchObject({ status: "value", value: 70 });
      expect(book.getReceipt("adjust")).toBeUndefined();
      expect(book.history()).toEqual({ undo: false, redo: false });
      expect(entries).toEqual([]);
      expect(observed).toEqual([]);
    }

    // The original review remains valid. Each successful transition publishes one replayable patch.
    fault = undefined;
    const receipt = await book.commit(candidate.id);
    expect(await book.commit(candidate.id)).toEqual(receipt);
    expect(book.getReceipt("adjust")).toEqual(receipt);
    await replica.replay(entries[0]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    for (const direction of ["undo", "redo"] as const) {
      const undo = direction === "undo";
      const before = book.snapshot();
      fault = "storage";
      await expect(book[direction](direction)).rejects.toThrow("Storage full");
      expect(book.snapshot()).toEqual(before);
      expect(book.readCell(balance).result).toMatchObject({ value: undo ? 90 : 70 });
      expect(book.history()).toEqual({ undo, redo: !undo });
      expect(book.getReceipt(direction)).toBeUndefined();
      fault = undefined;
      const moved = await book[direction](direction);
      expect(await book[direction](direction)).toEqual(moved);
      await replica.replay(entries.at(-1)!);
      expect(replica.session.snapshot()).toEqual(book.snapshot());
      for (const session of [book, replica.session]) expect(session.readCell(balance).result).toMatchObject({ value: undo ? 70 : 90 });
    }
    expect(entries.map(entry => entry.kind)).toEqual(["commit", "undo", "redo"]);
    expect(observed).toEqual([1, 2, 3]);
  } finally { await book.close(); await replica.session.close(); }
});

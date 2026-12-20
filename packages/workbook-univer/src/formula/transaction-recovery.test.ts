import { openWorkbookJournal, parseWorkbookRange, type WorkbookCalculationFactory, type WorkbookCommandCall,
  type WorkbookJournalEntry, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const source: WorkbookSnapshot = {
  version: 1, id: "billing", name: "明细和汇总", revision: 0,
  sheets: [
    { id: "sales", name: "明细", cells: [
      { row: 1, column: 1, input: { kind: "value", value: 10 } },
      { row: 1, column: 2, input: { kind: "formula", formula: "=B2*2" } },
      { row: 2, column: 1, input: { kind: "value", value: 20 } },
      { row: 2, column: 2, input: { kind: "formula", formula: "=B3*2" } }
    ] },
    { id: "report", name: "汇总", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=SUM(订单金额)" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "='明细'!C3" } }
    ] }
  ],
  definedNames: [{ id: "total", name: "订单金额", target: { kind: "range", range: parseWorkbookRange("sales", "C2:C3") } }]
};
const paste: WorkbookCommandCall = {
  name: "pasteCells", target: parseWorkbookRange("sales", "B2:C3"), params: {
    cells: [[{ kind: "value", value: 50 }, { kind: "formula", formula: "=A1*3" }],
      [{ kind: "value", value: 70 }, { kind: "formula", formula: "=A2*3" }]],
    source: { rows: [0, 1], startColumn: 0 },
    formats: { styles: [{ numberFormat: "#,##0.00" }], indexes: [[0, 0], [0, 0]] }
  }
};
const insert: WorkbookCommandCall = { name: "insertRows", target: parseWorkbookRange("sales", "A3"), params: {} };
const total = { sheetId: "report", row: 0, column: 0 };

/** @param book - Authority or replica. @param pasted - Whether the two rows replaced the initial amounts.
 * @param shifted - Whether a blank row separates them. */
function expectLedger(book: WorkbookSession, pasted: boolean, shifted: boolean): void {
  const last = shifted ? 4 : 3;
  const cell = { sheetId: "sales", row: last - 1, column: 2 };
  if (shifted) expect(book.readCell({ ...cell, row: 2 }).input).toBeNull();
  expect(book.readCell(cell).input).toEqual({ kind: "formula", formula: "=B" + last + (pasted ? "*3" : "*2") });
  expect(book.readFormat(cell).numberFormat).toBe(pasted ? "#,##0.00" : undefined);
  expect(book.definedNames()[0]?.target).toEqual({ kind: "range", range: parseWorkbookRange("sales", "C2:C" + last) });
  expect(book.readCell(total).result).toEqual({ status: "value", value: pasted ? 360 : 60 });
  expect(book.readCell({ ...total, column: 1 })).toMatchObject({
    input: { formula: "='明细'!C" + last }, result: { status: "value", value: pasted ? 210 : 40 }
  });
}

it("keeps formatted pastes, shifted references, history and replay on the same confirmed revision through failures", async () => {
  const entries: WorkbookJournalEntry[] = [];
  let fault: "calculate" | "revoke" | "persist" | undefined;
  let writable = true;
  const calculation: WorkbookCalculationFactory = async (snapshot, layout) => {
    // Moving a defined range opens a detached solver. Failed sparse writes reopen the confirmed snapshot.
    const staged = snapshot.revision > entries.length;
    if (staged && fault === "calculate") throw new Error("Interrupted rebuild");
    const solver = await openUniverWorkbookCalculation(snapshot, layout);
    if (staged && fault === "revoke") writable = false;
    return {
      ...solver,
      async apply(changes, rules) {
        if (fault === "calculate") {
          await solver.apply(changes.slice(0, 1), rules);
          throw new Error("Interrupted paste");
        }
        await solver.apply(changes, rules);
        if (fault === "revoke") writable = false;
      }
    };
  };
  const { session: book } = await openWorkbookJournal(source, {
    calculation, authorizeWrite: () => writable,
    persist(entry) {
      if (fault === "persist") throw new Error("Storage full");
      entries.push(JSON.parse(JSON.stringify(entry)) as WorkbookJournalEntry);
    }
  });
  const replica = await openWorkbookJournal(source, { calculation: openUniverWorkbookCalculation, isEditable: () => false });
  const seen: unknown[] = [];
  book.subscribe(({ receipt }) => seen.push([book.revision, book.getReceipt(receipt.operationId)?.revision,
    entries.length, book.readCell(total).result, book.history()]));
  try {
    for (const [id, action, pasted, shifted] of [
      ["paste", paste, true, false], ["insert", insert, true, true],
      ["undo-insert", "undo", true, false], ["undo-paste", "undo", false, false],
      ["redo-paste", "redo", true, false], ["redo-insert", "redo", true, true]
    ] as const) {
      const before = book.snapshot(), history = book.history(), baseRevision = book.revision;
      const candidate = typeof action === "string" ? undefined : book.prepare({ baseRevision, operationId: id, commands: [action] });
      /** @returns The same logical operation on every retry. */
      const submit = () => typeof action === "string" ? book[action](id) : book.commit(candidate!.id);
      for (fault of ["calculate", "revoke", "persist"] as const) {
        if (fault === "persist") await expect(submit()).rejects.toThrow("Storage full");
        else await expect(submit()).rejects.toMatchObject({ code: fault === "calculate" ? "calculation-failed" : "permission-denied" });
        writable = true;
        expect(book.snapshot()).toEqual(before);
        expect(book.readCell(total)).toEqual(replica.session.readCell(total));
        expect(book.history()).toEqual(history);
        expect(book.getReceipt(id)).toBeUndefined();
        expect(entries).toHaveLength(baseRevision);
        expect(seen).toHaveLength(baseRevision);
      }
      fault = undefined;
      const receipt = await submit();
      expect(await submit()).toEqual(receipt);
      const revision = baseRevision + 1;
      expect(receipt).toMatchObject({ operationId: id, revision });
      expect(seen).toHaveLength(revision);
      expect(seen.at(-1)).toEqual([revision, revision, revision, { status: "value", value: pasted ? 360 : 60 }, book.history()]);
      const saved = entries.at(-1)!;
      await replica.replay(saved);
      expect(replica.session.snapshot()).toEqual(book.snapshot());
      for (const session of [book, replica.session]) expectLedger(session, pasted, shifted);
    }
  } finally { await book.close(); await replica.session.close(); }
});

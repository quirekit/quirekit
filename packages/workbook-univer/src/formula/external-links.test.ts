import { openWorkbookJournal, parseWorkbookRange, type WorkbookEdit, type WorkbookExternalLinkEdit, type WorkbookJournalEntry, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const sourceRange = "'[1]源表'!$B$2:$B$3";
const checkpoint: WorkbookSnapshot = {
  version: 1, revision: 0, id: "orders", name: "QuireKitExternal_1",
  externalLinks: [
    { slot: 1, name: "收款.xlsx", sheets: [{ name: "源表", cells: [
      { row: 1, column: 1, result: { status: "value", value: 7 } },
      { row: 2, column: 1, result: { status: "value", value: 13 } },
      { row: 3, column: 1, result: { status: "value", value: "0007" } },
      { row: 4, column: 1, result: { status: "error", code: "#N/A" } }
    ] }] }
  ],
  sheets: [{ id: "report", name: "汇总", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=SUM(" + sourceRange + ")" } },
    { row: 0, column: 1, input: { kind: "value", value: 5 } },
    { row: 1, column: 0, input: { kind: "formula", formula: "=A1+B1" } },
    { row: 2, column: 0, input: { kind: "formula", formula: "='[1]源表'!$B$4" } },
    { row: 3, column: 0, input: { kind: "formula", formula: "='[1]源表'!$B$5" } },
    { row: 4, column: 0, input: { kind: "formula", formula: "=IFERROR('[1]源表'!B6,99)" } },
    { row: 5, column: 0, input: { kind: "formula", formula: "=" + sourceRange } }
  ] }]
};

it("calculates external ranges offline, preserves authored formulas, and replays edits of their dependents", async () => {
  const log: WorkbookJournalEntry[] = [];
  const options = { calculation: openUniverWorkbookCalculation };
  const journal = await openWorkbookJournal(checkpoint, { ...options, persist(entry) { log.push(entry); return undefined; } });
  const replica = await openWorkbookJournal(checkpoint, options);
  const book = journal.session;
  /** @param row - Zero-based report row. @returns Cell outcome from the owning workbook. */
  const result = (row: number) => book.readCell({ sheetId: "report", column: 0, row }).result;
  try {
    expect(book.worksheets().map(sheet => sheet.name)).toEqual(["汇总"]);
    expect(result(0)).toEqual({ status: "value", value: 20 });
    expect(result(1)).toEqual({ status: "value", value: 25 });
    expect(result(2)).toEqual({ status: "value", value: "0007" });
    expect(result(3)).toEqual({ status: "error", code: "#N/A" });
    expect(result(4)).toEqual({ status: "value", value: 99 });
    expect(result(5)).toEqual({ status: "value", value: 7 });
    expect(result(6)).toEqual({ status: "value", value: 13 });
    expect(book.readCell({ sheetId: "report", row: 0, column: 0 }).input).toEqual(checkpoint.sheets[0]?.cells[0]?.input);
    const candidate = book.prepare({ operationId: "adjust", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange("report", "B1"), params: { value: 8 } }
    ] });
    await book.commit(candidate.id);
    await replica.replay(log[0]!);
    expect(result(1)).toEqual({ status: "value", value: 28 });
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    await book.undo("undo-adjust");
    await replica.replay(log[1]!);
    expect(result(1)).toEqual({ status: "value", value: 25 });
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    expect(book.snapshot().externalLinks).toEqual(checkpoint.externalLinks);
  } finally { await Promise.all([book.close(), replica.session.close()]); }
});

it("commits a host-selected link and spill, changes the source, and reverses both across journal replicas", async () => {
  const saved: WorkbookJournalEntry[] = [];
  let writable = true;
  const seed: WorkbookSnapshot = { ...checkpoint, externalLinks: undefined,
    sheets: [{ id: "report", name: "汇总", cells: [{ row: 1, column: 1, input: { kind: "formula", formula: "=SUM(A1:A2)" } }] }] };
  const authority = await openWorkbookJournal(seed, { calculation: openUniverWorkbookCalculation, authorizeWrite: () => writable,
    persist(entry) { saved.push(entry); return undefined; } });
  const replica = await openWorkbookJournal(seed, { calculation: openUniverWorkbookCalculation, isEditable: () => false });
  const book = authority.session;
  const insert: WorkbookExternalLinkEdit = { kind: "add", slot: 1, name: "本期.xlsx", sheets: [{ name: "源表", cells: [
    { row: 1, column: 1, result: { status: "value", value: 27 } }, { row: 2, column: 1, result: { status: "value", value: 3 } }
  ] }] };
  const commands: WorkbookEdit["commands"] = [
    { name: "setExternalWorkbookLink", target: "workbook", params: insert },
    { name: "setCells", target: parseWorkbookRange("report", "A1"), params: { formula: "=" + sourceRange } }
  ];
  const total = { sheetId: "report", row: 1, column: 1 };
  try {
    expect(book.commands().find(command => command.name === "setExternalWorkbookLink")?.hostOnly).toBe(true);
    const request = { operationId: "insert", baseRevision: 0, commands };
    writable = false;
    expect(() => book.prepare(request)).toThrow();
    expect(book.externalLinks()).toEqual([]);
    writable = true;
    const receipt = await book.commit(book.prepare(request).id);
    expect(receipt.externalLinksChanged).toBe(true);
    await replica.replay(saved[0]!);
    expect(replica.session.readCell(total).result).toEqual({ status: "value", value: 30 });

    const updated: WorkbookExternalLinkEdit = { ...insert, kind: "replace", name: "下期.xlsx", sheets: [{ name: "源表", cells: [
      { row: 1, column: 1, result: { status: "value", value: 70 } }, { row: 2, column: 1, result: { status: "value", value: 8 } }
    ] }] };
    await book.commit(book.prepare({ operationId: "replace", baseRevision: 1, commands: [
      { name: "setExternalWorkbookLink", target: "workbook", params: updated }
    ] }).id);
    await replica.replay(saved[1]!);
    expect(replica.session.readCell(total).result).toEqual({ status: "value", value: 78 });
    expect(replica.session.externalLinks()[0]?.name).toBe("下期.xlsx");
    await book.undo("undo-replace");
    await replica.replay(saved[2]!);
    expect(replica.session.readCell(total).result).toEqual({ status: "value", value: 30 });
    await book.undo("undo-insert");
    await replica.replay(saved[3]!);
    expect(replica.session.externalLinks()).toEqual([]);
    expect(replica.session.readCell(total).result).toEqual({ status: "value", value: 0 });
    await book.redo("redo-insert");
    await replica.replay(saved[4]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
  } finally { await Promise.all([book.close(), replica.session.close()]); }
});

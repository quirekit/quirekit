import { expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import { openWorkbook, openWorkbookJournal, parseWorkbookRange, type WorkbookJournalEntry, type WorkbookSession, type WorkbookSnapshot } from "../index";

const original: WorkbookSnapshot = { version: 1, revision: 0, id: "directory", name: "Follow-up", sheets: [
  { id: "orders", name: "订单", cells: [
    { row: 1, column: 0, input: { kind: "value", value: 42 } },
    { row: 2, column: 0, input: { kind: "value", value: "原文本" } }
  ] },
  { id: "log", name: "进度'明细", cells: [] }
] };

/** @param workbook - Workbook under test. @param name - Registered command. @param at - Anchor range.
 * @param params - Canonical command options. @returns Prepared edit against the current checkpoint. */
function prepare(workbook: WorkbookSession, name: string, at: ReturnType<typeof parseWorkbookRange>, params: unknown = {}) {
  return workbook.prepare({ operationId: name + "-" + workbook.revision, baseRevision: workbook.revision, commands: [{ name, target: at, params }] });
}

it("changes a destination independently of the underlying input and replays link-only history", async () => {
  const journal: WorkbookJournalEntry[] = [];
  const authority = await openWorkbookJournal(original, { persist(entry) { journal.push(entry); return undefined; } });
  const replica = await openWorkbookJournal(original, { isEditable: () => false });
  const workbook = authority.session;
  const a2 = parseWorkbookRange("orders", "A2");
  const cell = { sheetId: "orders", row: 1, column: 0 };
  try {
    const add = prepare(workbook, "setCellHyperlink", a2, { target: { kind: "external", href: "example.test/path" } });
    expect(add.changedCells).toBe(1);
    await workbook.commit(add.id);
    const link = { target: { kind: "external", href: "https://example.test/path" } };
    expect(workbook.readCell(cell)).toMatchObject({ input: { kind: "value", value: 42 }, hyperlink: link });
    expect(workbook.snapshot().sheets[0]?.hyperlinks).toEqual([{ row: 1, column: 0, hyperlink: link }]);
    await workbook.commit(prepare(workbook, "removeCellHyperlink", a2).id);
    expect(workbook.readCell(cell).hyperlink).toBeUndefined();
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: 42 });
    await workbook.undo("restore-link");
    for (const entry of journal) await replica.replay(structuredClone(entry));
    expect(replica.session.snapshot()).toEqual(workbook.snapshot());
  } finally { await Promise.all([workbook.close(), replica.session.close()]); }
});

it("moves internal targets with axis edits and checks permission for every affected link", async () => {
  let denyFormulaSheet = false;
  const workbook = await openWorkbook(original, { authorizeWrite: ranges => !denyFormulaSheet || ranges.every(range => range.sheetId !== "orders") });
  const anchor = parseWorkbookRange("orders", "A3");
  const cell = { sheetId: "orders", row: 2, column: 0 };
  try {
    const target = { kind: "worksheet", sheetId: "log", range: "B2:B3" };
    await workbook.commit(prepare(workbook, "setCellHyperlink", anchor, { target, text: "查看进度" }).id);
    denyFormulaSheet = true;
    expect(() => prepare(workbook, "insertRows", parseWorkbookRange("log", "B2"))).toThrow();
    denyFormulaSheet = false;
    const insertion = prepare(workbook, "insertRows", parseWorkbookRange("log", "B2"));
    denyFormulaSheet = true;
    await expect(workbook.commit(insertion.id)).rejects.toMatchObject({ code: "permission-denied" });
    denyFormulaSheet = false;
    await workbook.commit(insertion.id);
    expect(workbook.readCell(cell)).toMatchObject({ input: { kind: "value", value: "查看进度" },
      hyperlink: { target: { kind: "worksheet", range: parseWorkbookRange("log", "B3:B4") } } });
    await workbook.commit(prepare(workbook, "deleteWorksheet", parseWorkbookRange("log", "A1")).id);
    expect(workbook.readCell(cell)).toMatchObject({ input: { kind: "value", value: "查看进度" } });
    expect(workbook.readCell(cell).hyperlink).toBeUndefined();
    await workbook.undo("restore-target");
    expect(workbook.readCell(cell).hyperlink?.target).toEqual({ kind: "worksheet", range: parseWorkbookRange("log", "B3:B4") });
  } finally { await workbook.close(); }
});

it("checks schemes, credentials and missing destinations before writing a visible label", async () => {
  const workbook = await openWorkbook(original);
  try {
    const target = parseWorkbookRange("orders", "A3");
    for (const href of ["javascript:alert(1)", "//example.test", "https://user:pass@example.test/", "file:///tmp/file.xlsx"]) {
      expect(() => prepare(workbook, "setCellHyperlink", target, { text: "new", target: { kind: "external", href } })).toThrow();
    }
    expect(() => prepare(workbook, "setCellHyperlink", target, { target: { kind: "worksheet", sheetId: "missing", range: "A1" } })).toThrow();
    expect(workbook.readCell({ sheetId: "orders", row: 2, column: 0 }).input).toEqual({ kind: "value", value: "原文本" });
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

it("keeps a named link attached to its definition across rename, local copy and delete undo", async () => {
  const workbook = await openWorkbook(original);
  const source = parseWorkbookRange("orders", "A2");
  const definition = parseWorkbookRange("log", "B2:B4");
  const cell = { sheetId: "orders", row: 1, column: 0 };
  const options = { id: "local-ledger", name: "LedgerTotals", scopeSheetId: "orders" };
  const target = { kind: "definedName", nameId: options.id };
  try {
    await workbook.commit(prepare(workbook, "defineWorkbookName", definition, options).id);
    await workbook.commit(prepare(workbook, "setCellHyperlink", source, { target }).id);
    await workbook.commit(prepare(workbook, "defineWorkbookName", definition, { ...options, name: "UpdatedTotals" }).id);
    expect(workbook.readHyperlink(cell)?.target).toEqual(target);
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: 42 });
    const copyId = uuidv4();
    await workbook.commit(prepare(workbook, "duplicateWorksheet", source, { newSheetId: copyId }).id);
    const copy = workbook.definedNames().find(name => name.scopeSheetId === copyId);
    expect(copy?.target).toEqual({ kind: "range", range: definition });
    expect(workbook.readHyperlink({ ...cell, sheetId: copyId })?.target).toEqual({ kind: "definedName", nameId: copy?.id });
    await workbook.commit(prepare(workbook, "removeWorkbookName", definition, { id: options.id }).id);
    expect(workbook.readHyperlink(cell)).toBeNull();
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: 42 });
    await workbook.undo("restore-name-and-link");
    expect(workbook.definedNames().find(name => name.id === options.id)?.name).toBe("UpdatedTotals");
    expect(workbook.readHyperlink(cell)?.target).toEqual(target);
  } finally { await workbook.close(); }
});

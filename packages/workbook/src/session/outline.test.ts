import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookColumns, workbookOutlineGroups, type WorkbookSession, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "outline", name: "Inventory",
  sheets: [{ id: "stock", name: "Stock", cells: [{ row: 4, column: 1, input: { kind: "value", value: 12 } }] }]
};

/** @param book - Workbook under test. @param name - Registered command.
 * @param target - Worksheet coordinates of the requested outline. @param params - Command parameters.
 * @returns Committed transaction. */
function edit(book: WorkbookSession, name: string, target: string, params: unknown) {
  return book.commit(book.prepare({ operationId: name + book.revision, baseRevision: book.revision,
    commands: [{ name, target: parseWorkbookRange("stock", target), params }] }).id);
}

it("retains the inner fold when the outer group opens, separately from hand-hidden rows", async () => {
  const book = await openWorkbook(seed);
  const axis = { axis: "row" };
  /** @param row - One-based worksheet row. @returns Its effective visibility. */
  const hidden = (row: number) => book.isCellHidden({ sheetId: "stock", row: row - 1, column: 1 });
  try {
    await edit(book, "groupWorksheetAxis", "A3:A9", axis);
    await edit(book, "groupWorksheetAxis", "A5:A7", axis);
    await edit(book, "setWorksheetGroupCollapsed", "A5:A7", { ...axis, level: 2, collapsed: true });
    await edit(book, "setWorksheetGroupCollapsed", "A3:A9", { ...axis, level: 1, collapsed: true });
    expect([3, 5, 7, 9].map(hidden)).toEqual([true, true, true, true]);
    await edit(book, "setWorksheetDimension", "A5", { ...axis, hidden: true });
    await edit(book, "setWorksheetGroupCollapsed", "A3:A9", { ...axis, level: 1, collapsed: false });
    expect([3, 5, 7, 9].map(hidden)).toEqual([false, true, true, false]);
    expect(book.readAxisDimension("stock", "row", 6).hidden).toBe(false);
    await edit(book, "showWorksheetOutlineLevel", "A1", { ...axis, level: 3 });
    expect([3, 5, 7, 9].map(hidden)).toEqual([false, true, false, false]);
    await book.undo("undo-show");
    expect(hidden(7)).toBe(true);
    await book.redo("redo-show");
    expect(hidden(7)).toBe(false);
    expect(book.readCell({ sheetId: "stock", row: 4, column: 1 }).input).toEqual(seed.sheets[0]!.cells[0]!.input);
  } finally { await book.close(); }
});

it("authorizes the real affected axes and maps nested groups through structural edits", async () => {
  let allow = false;
  const book = await openWorkbook(seed, {
    authorizeWrite: ranges => allow || ranges.every(range => range.endColumn < workbookColumns - 1)
  });
  try {
    expect(() => edit(book, "groupWorksheetAxis", "B3:B8", { axis: "row" })).toThrow(/permission/u);
    allow = true;
    await edit(book, "groupWorksheetAxis", "B3:B8", { axis: "row" });
    await edit(book, "groupWorksheetAxis", "B5:B6", { axis: "row" });
    await edit(book, "setWorksheetGroupCollapsed", "B5:B6", { axis: "row", level: 2, collapsed: true });
    await edit(book, "insertRows", "C6", { position: "before" });
    expect(workbookOutlineGroups(book.worksheetOutline("stock")?.row)).toEqual([
      { first: 2, last: 8, level: 1, collapsed: false },
      { first: 4, last: 6, level: 2, collapsed: true }
    ]);
    await edit(book, "ungroupWorksheetAxis", "B3:B9", { axis: "row" });
    expect(workbookOutlineGroups(book.worksheetOutline("stock")?.row)).toEqual([
      { first: 4, last: 6, level: 1, collapsed: true }
    ]);
    await book.undo("restore-outer");
    expect(workbookOutlineGroups(book.worksheetOutline("stock")?.row)).toHaveLength(2);
  } finally { await book.close(); }
});

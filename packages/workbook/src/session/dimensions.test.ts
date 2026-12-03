import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookColumns, type WorkbookSession, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "list", name: "Inventory",
  sheets: [{ id: "stock", name: "Stock", cells: [{ row: 2, column: 1, input: { kind: "value", value: 12 } }] }]
};

/** @param workbook - Open worksheet session. @param name - Registered command.
 * @param address - Coordinate used to describe the affected axes. @param params - Authored edit.
 * @returns Receipt published by the ordinary command path. */
function edit(workbook: WorkbookSession, name: string, address: string, params: unknown) {
  const candidate = workbook.prepare({
    operationId: name + workbook.revision, baseRevision: workbook.revision,
    commands: [{ name, target: parseWorkbookRange("stock", address), params }]
  });
  return workbook.commit(candidate.id);
}

it("authorizes the whole axis and keeps size and visibility independent through history", async () => {
  let wholeAxisAllowed = false;
  const calculation = vi.fn(async () => ({
    apply: async () => {}, close() {}, read: () => ({ status: "unavailable" as const }), translate: (formula: string) => formula
  }));
  const book = await openWorkbook(seed, {
    calculation,
    authorizeWrite: scopes => wholeAxisAllowed || scopes.every(scope => scope.endColumn < workbookColumns - 1),
    appearance: { styles: [], sheets: new Map([["stock", {
      rows: new Map([[2, { hidden: true, size: 40 }]]), columns: [], merges: [], cellStyles: {}, showGridlines: true
    }]]) }
  });
  try {
    expect(() => edit(book, "setWorksheetDimension", "B3", { axis: "row", size: 36 })).toThrow(/permission/u);
    wholeAxisAllowed = true;
    const receipt = await edit(book, "setWorksheetDimension", "B3:B4", { axis: "row", size: 36 });
    expect(receipt).toMatchObject({ changedCells: 0, dimensionChanges: [{ after: {
      rows: [{ first: 2, last: 3, size: 36 }]
    } }] });
    expect(calculation).toHaveBeenCalledTimes(1);
    const cell = { sheetId: "stock", row: 2, column: 1 };
    expect(book.isCellHidden(cell)).toBe(true);
    await edit(book, "setWorksheetDimension", "B3", { axis: "row", hidden: false });
    expect(book.readAxisDimension("stock", "row", 2)).toEqual({ size: 36, hidden: false });
    expect(book.isCellHidden(cell)).toBe(false);
    expect(calculation).toHaveBeenCalledTimes(2);
    await book.undo("restore-manual-hide");
    expect(book.readAxisDimension("stock", "row", 2)).toEqual({ size: 36, hidden: true });
    await book.redo("show-again");
    expect(book.readAxisDimension("stock", "row", 2)).toEqual({ size: 36, hidden: false });
    expect(book.readCell(cell).input).toEqual({ kind: "value", value: 12 });
  } finally { await book.close(); }
});

it("splits spans at field overrides and relocates them through insertion and duplication", async () => {
  const book = await openWorkbook(seed);
  try {
    await edit(book, "setWorksheetDimension", "B2:D2", { axis: "column", size: 18 });
    await edit(book, "setWorksheetDimension", "C2", { axis: "column", hidden: true });
    await edit(book, "insertColumns", "C2", { position: "before" });
    expect(book.snapshot().sheets[0]?.dimensions?.columns).toEqual([
      { first: 1, last: 1, size: 18 }, { first: 3, last: 3, size: 18, hidden: true }, { first: 4, last: 4, size: 18 }
    ]);
    const newSheetId = "00000000-0000-4000-8000-000000000001";
    await edit(book, "duplicateWorksheet", "A1", { newSheetId, name: "Stock Copy" });
    await edit(book, "setWorksheetDimension", "D2", { axis: "column", hidden: false, size: 21 });
    expect(book.readAxisDimension(newSheetId, "column", 3)).toEqual({ size: 18, hidden: true });
    expect(book.readAxisDimension("stock", "column", 3)).toEqual({ size: 21, hidden: false });
  } finally { await book.close(); }
});

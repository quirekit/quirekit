import { expect, it, vi } from "vitest";
import { v4 as uuidv4 } from "uuid";
import { openWorkbook, parseWorkbookRange, workbookRows, type WorkbookCalculation, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = {
  version: 1, id: "ledger", name: "Ledger", revision: 0, sheets: [
    { id: "orders", name: "Orders", cells: [{ row: 1, column: 0, input: { kind: "value", value: "0007" } }],
      formats: [{ row: 1, column: 1, format: { bold: true } }] },
    { id: "summary", name: "Summary", cells: [] }
  ]
};

/** @param workbook - Active session. @param operationId - Test operation ID. @param commands - Atomic edits. @returns The committed receipt. */
async function apply(workbook: WorkbookSession, operationId: string, commands: readonly WorkbookCommandCall[]) {
  return workbook.commit(workbook.prepare({ operationId, baseRevision: workbook.revision, commands }).id);
}

it("adds and edits sheets in one batch, copies format, moves and removes them with reversible identities", async () => {
  const workbook = await openWorkbook(seed);
  const newSheetId = uuidv4(), copyId = uuidv4();
  const original = parseWorkbookRange("orders", "A1");
  try {
    const receipt = await apply(workbook, "worksheet-batch", [
      { name: "addWorksheet", target: original, params: { newSheetId, name: "Returns" } },
      { name: "setCells", target: parseWorkbookRange(newSheetId, "A1"), params: { cells: [[{ kind: "value", value: 12 }]] } },
      { name: "insertRows", target: original, params: {} },
      { name: "duplicateWorksheet", target: original, params: { newSheetId: copyId } },
      { name: "moveWorksheet", target: parseWorkbookRange(copyId, "A1"), params: { position: 1 } },
      { name: "renameWorksheet", target: original, params: { name: "Sales" } },
      { name: "deleteWorksheet", target: original, params: {} }
    ]);
    expect(receipt.worksheetChanges).toMatchObject([
      { sheetId: newSheetId, before: null, after: { name: "Returns", index: 1 } },
      { sheetId: copyId, sourceSheetId: "orders", before: null, after: { name: "Orders (2)", index: 1 } },
      { sheetId: copyId, after: { index: 0 } },
      { sheetId: "orders", after: { name: "Sales" } },
      { sheetId: "orders", before: { name: "Sales" }, after: null }
    ]);
    expect(workbook.worksheets().map(sheet => sheet.id)).toEqual([copyId, newSheetId, "summary"]);
    expect(workbook.readCell({ sheetId: newSheetId, row: 0, column: 0 }).input).toMatchObject({ value: 12 });
    expect(workbook.readCell({ sheetId: copyId, row: 2, column: 0 }).input).toMatchObject({ value: "0007" });
    expect(workbook.readFormat({ sheetId: copyId, row: 2, column: 1 })).toMatchObject({ bold: true });
    const copy = workbook.snapshot().sheets[0];
    expect(copy?.origin).toMatchObject({ sheetId: "orders", axisSplices: [{ sheetId: copyId, index: 0, kind: "insert" }] });
    await workbook.undo("undo-batch");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
    expect(workbook.snapshot().axisSplices).toBeUndefined();
    await workbook.redo("redo-batch");
    const current = workbook.snapshot();
    const reopened = await openWorkbook(current);
    try {
      expect(reopened.snapshot().sheets[0]).toEqual(copy);
      expect(current.retiredSheetIds).toEqual(["orders"]);
      await apply(reopened, "delete-returned", [
        { name: "deleteWorksheet", target: parseWorkbookRange(newSheetId, "A1"), params: {} }
      ]);
      const checkpoint = await openWorkbook(reopened.snapshot());
      try {
        expect(() => checkpoint.prepare({ operationId: "duplicate-id", baseRevision: checkpoint.revision, commands: [
          { name: "addWorksheet", target: parseWorkbookRange(copyId, "A1"), params: { newSheetId } }
        ] })).toThrow(/already been used/u);
      } finally { await checkpoint.close(); }
    } finally { await reopened.close(); }
  } finally { await workbook.close(); }
});

it("keeps the last worksheet and validates Excel names and final positions", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [seed.sheets[0]!] });
  const target = parseWorkbookRange("orders", "A1");
  try {
    for (const [name, params] of [
      ["deleteWorksheet", {}], ["renameWorksheet", { name: "'Orders" }], ["renameWorksheet", { name: "Q1/Q2" }],
      ["addWorksheet", { name: "orders" }], ["moveWorksheet", { position: 2 }]
    ] as const) {
      expect(() => workbook.prepare({ operationId: "invalid", baseRevision: 0, commands: [{ name, target, params }] }))
        .toThrow(expect.objectContaining({ code: "invalid-input" }));
    }
    expect(await apply(workbook, "same-position", [{ name: "moveWorksheet", target, params: { position: 1 } }]))
      .toMatchObject({ revision: 0, changedCells: 0 });
    expect(workbook.history()).toEqual({ undo: false, redo: false });
  } finally { await workbook.close(); }
});

it("changes worksheet tab colors in history without editing the grid or recalculating", async () => {
  const calculate = vi.fn(async (): Promise<WorkbookCalculation> => ({
    read: () => ({ status: "value", value: 7 }), apply: async () => {}, translate: text => text, close() {}
  }));
  let canWriteOrders = true;
  const workbook = await openWorkbook(seed, { calculation: calculate,
    authorizeWrite: scopes => canWriteOrders || scopes.every(scope => scope.sheetId !== "orders" || scope.endRow < workbookRows - 1) });
  const target = parseWorkbookRange("orders", "A1");
  try {
    const command = { name: "setWorksheetTabColor", target, params: { color: "#ab349e" } };
    canWriteOrders = false;
    expect(() => workbook.prepare({ operationId: "protected-color", baseRevision: 0, commands: [command] })).toThrow(/permission/u);
    canWriteOrders = true;
    const receipt = await apply(workbook, "red-tab", [command]);
    expect(receipt).toMatchObject({ changedCells: 0, worksheetChanges: [{ sheetId: "orders",
      before: { name: "Orders", index: 0 }, after: { name: "Orders", index: 0, tabColor: "#AB349E" } }] });
    expect(workbook.directory().sheets[0]?.tabColor).toBe("#AB349E");
    expect(workbook.snapshot().sheets[0]?.cells).toEqual(seed.sheets[0]!.cells);
    expect((await apply(workbook, "same-tab-color", [command])).revision).toBe(receipt.revision);
    await workbook.undo("undo-tab-color");
    expect(workbook.worksheets()[0]?.tabColor).toBeUndefined();
    await workbook.redo("redo-tab-color");
    expect(workbook.worksheets()[0]?.tabColor).toBe("#AB349E");
    expect(calculate).toHaveBeenCalledTimes(1);

    const newSheetId = uuidv4();
    await apply(workbook, "copy-colored-tab", [{ name: "duplicateWorksheet", target, params: { newSheetId } }]);
    await apply(workbook, "clear-source-color", [{ ...command, params: { color: null } }]);
    expect(workbook.snapshot().sheets.map(sheet => sheet.tabColor)).toEqual([undefined, "#AB349E", undefined]);
  } finally { await workbook.close(); }
});

it("hides and restores a worksheet without replacing formula calculation or deleting its cells", async () => {
  const calculation = vi.fn(async (): Promise<WorkbookCalculation> => ({
    read: () => ({ status: "value", value: 7 }), apply: async () => {}, translate: text => text, close() {}
  }));
  const snapshot: WorkbookSnapshot = { ...seed, sheets: [...seed.sheets,
    { id: "reference", name: "Reference", visibility: "veryHidden", cells: [] }] };
  const workbook = await openWorkbook(snapshot, { calculation,
    authorizeWrite: scopes => scopes.every(scope => scope.sheetId !== "orders" || scope.endRow === workbookRows - 1) });
  try {
    const orders = parseWorkbookRange("orders", "A1");
    const receipt = await apply(workbook, "hide-orders", [{ name: "setWorksheetVisibility", target: orders, params: { visibility: "hidden" } }]);
    expect(receipt).toMatchObject({ changedCells: 0, worksheetChanges: [{ sheetId: "orders",
      before: { name: "Orders", index: 0 }, after: { name: "Orders", index: 0, visibility: "hidden" } }] });
    expect(workbook.worksheets()[0]?.visibility).toBe("hidden");
    expect(workbook.directory().sheets[0]?.visibility).toBe("hidden");
    expect(workbook.snapshot().sheets[0]?.cells).toEqual(seed.sheets[0]?.cells);
    for (const command of [
      { name: "setWorksheetVisibility", target: parseWorkbookRange("summary", "A1"), params: { visibility: "hidden" } },
      { name: "deleteWorksheet", target: parseWorkbookRange("summary", "A1"), params: {} },
      { name: "setWorksheetVisibility", target: parseWorkbookRange("reference", "A1"), params: { visibility: "visible" } }
    ]) {
      expect(() => workbook.prepare({ operationId: "blocked", baseRevision: workbook.revision, commands: [command] }))
        .toThrow(expect.objectContaining({ code: "invalid-input" }));
    }
    await workbook.undo("undo-hide");
    expect(workbook.worksheets()[0]?.visibility).toBeUndefined();
    await workbook.redo("redo-hide");
    expect(workbook.worksheets()[0]?.visibility).toBe("hidden");
    expect(calculation).toHaveBeenCalledTimes(1);
  } finally { await workbook.close(); }
});

it("rechecks whole-sheet authorization before publishing worksheet visibility", async () => {
  let blocked = false;
  const workbook = await openWorkbook(seed, { authorizeWrite: scopes =>
    !blocked || scopes.every(scope => scope.sheetId !== "orders" || scope.endRow < workbookRows - 1) });
  try {
    const candidate = workbook.prepare({ operationId: "hide-protected", baseRevision: 0, commands: [{
      name: "setWorksheetVisibility", target: parseWorkbookRange("orders", "A1"), params: { visibility: "hidden" }
    }] });
    blocked = true;
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
    expect(workbook.history().undo).toBe(false);
  } finally { await workbook.close(); }
});

it("discards a recalculated directory when write permission changes before publication", async () => {
  let started!: () => void, resume!: () => void;
  const opened = new Promise<void>(resolve => { started = resolve; });
  const release = new Promise<void>(resolve => { resume = resolve; });
  const stagedClosed = vi.fn();
  let writable = true;
  const workbook = await openWorkbook(seed, {
    isEditable: () => writable,
    authorizeWrite: scopes => scopes.some(scope => scope.endRow === workbookRows - 1) || scopes.every(scope => scope.sheetId === "summary"),
    async calculation(snapshot): Promise<WorkbookCalculation> {
      if (snapshot.revision > 0) {
        started();
        await release;
      }
      return { read: () => ({ status: "unavailable" }), apply: async () => {}, translate: text => text,
        close: snapshot.revision > 0 ? stagedClosed : () => {} };
    }
  });
  try {
    const edit = apply(workbook, "move", [{ name: "moveWorksheet", target: parseWorkbookRange("summary", "A1"), params: { position: 1 } }]);
    await opened;
    expect(workbook.worksheets().map(sheet => sheet.id)).toEqual(["orders", "summary"]);
    writable = false;
    resume();
    await expect(edit).rejects.toMatchObject({ code: "permission-denied" });
    expect(stagedClosed).toHaveBeenCalledOnce();
    expect(workbook.snapshot()).toEqual(seed);
    expect(workbook.history().undo).toBe(false);
  } finally { await workbook.close(); }
});

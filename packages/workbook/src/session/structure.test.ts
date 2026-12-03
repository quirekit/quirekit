import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookRows, type WorkbookAppearance, type WorkbookSnapshot } from "../index";

const input: WorkbookSnapshot = {
  version: 1, id: "workbook", name: "Workbook", revision: 0,
  sheets: [{ id: "orders", name: "Orders", cells: [{ row: 1, column: 1, input: { kind: "value", value: "0007" } }] }]
};
const appearance: WorkbookAppearance = {
  styles: [{}, { background: "#CAF5DF" }],
  sheets: new Map([["orders", {
    showGridlines: true, rows: new Map([[1, { size: 44 }]]), columns: [], merges: [], cellStyles: { 1: { 1: 1 } }
  }]])
};

it("applies structure, prior formats and subsequent cell edits as one reversible revision", async () => {
  const workbook = await openWorkbook(input, { appearance });
  const cell = { sheetId: "orders", row: 2, column: 0 };
  const blank = { ...cell, column: 1 };
  const target = parseWorkbookRange("orders", "C2");
  try {
    const candidate = workbook.prepare({ operationId: "relocate", baseRevision: 0, commands: [
      { name: "setCellFormat", target, params: { bold: true } },
      { name: "insertRows", target, params: {} },
      { name: "deleteColumns", target: parseWorkbookRange("orders", "A1:A1048576"), params: {} },
      { name: "setCells", target: parseWorkbookRange("orders", "A2"), params: { cells: [[{ kind: "value", value: "new" }]] } }
    ] });
    expect(candidate.axisSplices).toMatchObject([{ axis: "row", kind: "insert", index: 1 }, { axis: "column", kind: "delete", index: 0 }]);
    expect(workbook.revision).toBe(0);
    await workbook.commit(candidate.id);
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: "0007" });
    expect(workbook.readFormat(cell).background).toBe("#CAF5DF");
    expect(workbook.readCell(blank).input).toBeNull();
    expect(workbook.readFormat(blank).bold).toBe(true);
    const reopened = await openWorkbook(workbook.snapshot(), { appearance });
    try { expect(reopened.readFormat(cell).background).toBe("#CAF5DF"); }
    finally { await reopened.close(); }
    expect(await workbook.undo("restore")).toMatchObject({ axisSplices: [{ axis: "column", kind: "insert" }, { axis: "row", kind: "delete" }] });
    expect(workbook.snapshot().axisSplices).toBeUndefined();
    expect(workbook.snapshot().sheets).toEqual(input.sheets);
    await workbook.redo("repeat");
    expect(workbook.readFormat(blank).bold).toBe(true);
  } finally { await workbook.close(); }
});

it("authorizes the affected tail and records empty structural edits as real revisions", async () => {
  let allowTail = false;
  const workbook = await openWorkbook(input, { authorizeWrite: ranges => allowTail || ranges.every(range => range.endRow < workbookRows - 1) });
  try {
    const command = { name: "deleteRows", target: parseWorkbookRange("orders", "A9"), params: {} };
    expect(() => workbook.prepare({ operationId: "denied", baseRevision: 0, commands: [command] })).toThrow(/permission/iu);
    allowTail = true;
    const candidate = workbook.prepare({ operationId: "empty", baseRevision: 0, commands: [command] });
    expect(candidate.changedCells).toBe(0);
    allowTail = false;
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
    allowTail = true;
    expect(await workbook.commit(candidate.id)).toMatchObject({ revision: 1, changedCells: 0 });
    expect((await workbook.undo("undo-empty"))?.revision).toBe(2);
    expect(workbook.snapshot().axisSplices).toBeUndefined();
  } finally { await workbook.close(); }
});

it("refuses insertions that would displace content past Excel's coordinate limit", async () => {
  const seed = { ...input, sheets: [{ ...input.sheets[0]!, cells: [{ row: workbookRows - 1, column: 8, input: { kind: "value", value: 12 } as const }] }] };
  const workbook = await openWorkbook(seed);
  try {
    expect(() => workbook.prepare({ operationId: "too-far", baseRevision: 0, commands: [
      { name: "insertRows", target: parseWorkbookRange("orders", "A1"), params: {} }
    ] })).toThrow(/outside the worksheet/u);
    expect(workbook.snapshot()).toEqual(seed);
  } finally { await workbook.close(); }
});

it("moves intact merges and rejects a partial merge or an overflowing styled blank atomically", async () => {
  const target = (a1: string) => parseWorkbookRange("orders", a1);
  const workbook = await openWorkbook({ ...input, sheets: [{ ...input.sheets[0]!, merges: [target("B2:C2")] }] }, {
    appearance: { ...appearance, sheets: new Map([["orders", {
      ...appearance.sheets.get("orders")!, cellStyles: { [workbookRows - 1]: { 5: 1 } }
    }]]) }
  });
  try {
    for (const area of ["B2", "F2"]) {
      expect(() => workbook.prepare({ operationId: "reject-" + area, baseRevision: 0, commands: [
        { name: "insertCells", target: target(area), params: { direction: "down" } }
      ] })).toThrow(area === "B2" ? /合并/u : /formatting outside/u);
      expect(workbook.revision).toBe(0);
    }
    const moved = workbook.prepare({ operationId: "move-merge", baseRevision: 0, commands: [
      { name: "insertCells", target: target("B2:C2"), params: { direction: "down" } }
    ] });
    await workbook.commit(moved.id);
    expect(workbook.mergedRanges("orders")).toEqual([target("B3:C3")]);
    expect(workbook.readCell({ sheetId: "orders", row: 2, column: 1 }).input).toMatchObject({ value: "0007" });
    await workbook.undo("restore-intact-merge");
    expect(workbook.mergedRanges("orders")).toEqual([target("B2:C2")]);
  } finally { await workbook.close(); }
});

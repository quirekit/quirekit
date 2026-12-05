import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCalculationFactory, type WorkbookSnapshot } from "../index";

const sheetId = "list";
const commentId = "0d075914-3530-451f-bee4-d4d503be7929";
/** @param address - A1 coordinates in the fixture. @returns The corresponding worksheet rectangle. */
const range = (address: string) => parseWorkbookRange(sheetId, address);
/** @returns Static calculated results for the fixture's authored formulas. */
const calculation: WorkbookCalculationFactory = async () => ({
  apply: async () => {},
  read: ({ column }) => column === 3 ? { status: "error", code: "#DIV/0!" } : { status: "value", value: 20 },
  translate: formula => formula,
  close() {}
});
const fixture: WorkbookSnapshot = { version: 1, id: "location", revision: 0, name: "定位", sheets: [{ id: sheetId, name: "记录", cells: [
  { row: 0, column: 0, input: { kind: "value", value: 10 } },
  { row: 0, column: 1, input: { kind: "formula", formula: "=A1*2" } },
  { row: 0, column: 3, input: { kind: "formula", formula: "=A1/0" } },
  { row: 1, column: 0, input: { kind: "value", value: 20 } },
  { row: 1, column: 1, input: { kind: "formula", formula: "=A2" } },
  { row: 1, column: 2, input: { kind: "value", value: 20 } },
  { row: 2, column: 0, input: { kind: "value", value: "10" } },
  { row: 2, column: 2, input: { kind: "value", value: true } }
], merges: [range("C3:D3")], dimensions: {
  rows: [{ first: 1, last: 1, hidden: true }], columns: [{ first: 1, last: 1, hidden: true }]
} }], commentThreads: [{ id: commentId, cell: { sheetId, row: 1, column: 3 }, range: range("C2:D2"), kind: "thread", resolved: false,
  messages: [{ id: commentId, author: { id: "reviewer", name: "审核人" }, text: "待复核" }] }] };

it("locates data types, blank cells, used positions and row or column differences at one revision", async () => {
  const workbook = await openWorkbook(fixture, { calculation });
  try {
    const anchor = { sheetId, row: 0, column: 0 };
    expect(workbook.locateCells(anchor, { kind: "data", formulas: true, types: ["number"] })).toEqual([range("B1:B2")]);
    expect(workbook.locateCells(anchor, { kind: "data", formulas: true, types: ["number"], scope: range("B2:D3") })).toEqual([range("B2")]);
    expect(workbook.locateCells(anchor, { kind: "data", types: ["error"] })).toEqual([range("D1")]);
    expect(workbook.locateCells(anchor, { kind: "data", constants: true, types: ["text", "logical"] })).toEqual([range("A3"), range("C3:D3")]);
    expect(workbook.locateCells(anchor, { kind: "blank", scope: range("A1:D3") })).toEqual([range("C1"), range("D2"), range("B3")]);
    expect(workbook.locateCells(anchor, { kind: "merged", scope: range("A3:C3") })).toEqual([range("C3:D3")]);
    expect(workbook.locateCells(anchor, { kind: "comments" })).toEqual([range("D2")]);
    expect(workbook.locateCells(anchor, { kind: "last" })).toEqual([range("D3")]);
    expect(workbook.locateCells(anchor, { kind: "region" })).toEqual([range("A1:D3")]);
    expect(workbook.locateCells(anchor, { kind: "row-differences", scope: range("A1:C2") })).toEqual([range("B1:C1")]);
    expect(workbook.locateCells(anchor, { kind: "column-differences", scope: range("A1:B3") })).toEqual([range("A2"), range("A3:B3")]);
    expect(workbook.revision).toBe(0);
    expect(workbook.history().undo).toBe(false);
  } finally { await workbook.close(); }
});

it("locates the last used row and column across native and authored formats, including after history and axis edits", async () => {
  const sheet = fixture.sheets[0]!;
  const cells = sheet.cells.map(cell => cell.input.kind === "formula" ? { ...cell, input: { kind: "value" as const, value: 20 } } : cell);
  const workbook = await openWorkbook({ ...fixture, sheets: [{ ...sheet, cells, formats: [
    { row: 4, column: 9, format: { bold: true } }
  ] }] }, { appearance: { styles: [{}, { background: "#F5DC80" }], sheets: new Map([[sheetId, {
    rows: new Map([[499, { style: 1 }]]), columns: [{ first: 23, last: 23, style: 1 }], merges: [], showGridlines: true,
    cellStyles: { 69: { 0: 1 }, 799: { 63: 0 } }
  }]]) } });
  const anchor = { sheetId, row: 0, column: 0 };
  /** @returns The whole sheet's final used position, regardless of the current selection. */
  const last = () => workbook.locateCells(anchor, { kind: "last", scope: range("A1:B2") });
  try {
    expect(last()).toEqual([range("J70")]);
    expect(workbook.directory().sheets[0]?.usedRange).toEqual(range("A1:D3"));
    expect(workbook.locateCells(anchor, { kind: "blank" })).toEqual([range("C1"), range("D2"), range("B3")]);
    expect(workbook.revision).toBe(0);

    await workbook.commit(workbook.prepare({ operationId: "format-beyond-last-cell", baseRevision: workbook.revision, commands: [{
      name: "setCellFormat", target: range("L80"), params: { background: "#FF8800" }
    }] }).id);
    expect(last()).toEqual([range("L80")]);
    await workbook.undo("undo-format-boundary");
    expect(last()).toEqual([range("J70")]);
    await workbook.redo("redo-format-boundary");
    expect(last()).toEqual([range("L80")]);
    await workbook.commit(workbook.prepare({ operationId: "insert-before-format-boundary", baseRevision: workbook.revision, commands: [{
      name: "insertRows", target: range("A2"), params: { position: "before" }
    }] }).id);
    expect(last()).toEqual([range("L81")]);
    await workbook.undo("undo-insert-before-format-boundary");
    expect(last()).toEqual([range("L80")]);
  } finally { await workbook.close(); }
});

it("intersects row and column visibility and rejects unbounded dense scans without changing selection data", async () => {
  const workbook = await openWorkbook(fixture);
  try {
    const anchor = { sheetId, row: 0, column: 0 };
    expect(workbook.locateCells(anchor, { kind: "visible", scope: range("A1:D4") }, [2]))
      .toEqual([range("A1"), range("C1:D1"), range("A4"), range("C4:D4")]);
    expect(() => workbook.locateCells(anchor, { kind: "blank", scope: range("A1:XFD1048576") }))
      .toThrow(expect.objectContaining({ code: "resource-limit" }));
    expect(workbook.locateCells(anchor, { kind: "data", constants: true, types: ["text"], scope: range("A1:XFD1048576") }))
      .toEqual([range("A3")]);
    expect(workbook.locateCells(anchor, { kind: "data", formulas: true })).toEqual([range("B1:B2"), range("D1")]);
    expect(() => workbook.locateCells(anchor, { kind: "data", formulas: true, types: ["error"] }))
      .toThrow(expect.objectContaining({ code: "calculation-unavailable" }));
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

it("locates every stored validation rectangle or rules with the active cell's relative settings", async () => {
  const workbook = await openWorkbook({ ...fixture, sheets: [{ ...fixture.sheets[0]!, validations: [
    { range: range("C2:C4"), definition: { type: "list", source: { kind: "range", a1: "$A2", relative: true } } },
    { range: range("H7:H1048576"), definition: { type: "list", source: { kind: "range", a1: "$A7", relative: true } } },
    { range: range("D3:D4"), definition: { type: "list", source: { kind: "range", a1: "$A7", relative: true } } },
    { range: range("F5"), definition: { type: "list", source: { kind: "range", a1: "$A5", relative: true }, allowBlank: true } },
    { range: range("K3:K4"), definition: { type: "custom", formula: "=ISNUMBER(J3)" } },
    { range: range("K7"), definition: { type: "custom", formula: "=ISNUMBER(J7)" } }
  ] }] });
  try {
    const anchor = { sheetId, row: 2, column: 2 };
    expect(workbook.locateCells(anchor, { kind: "validation" }))
      .toEqual([range("C2:C4"), range("D3:D4"), range("K3:K4"), range("F5"), range("H7:H1048576"), range("K7")]);
    expect(workbook.locateCells(anchor, { kind: "validation", validation: "same" })).toEqual([range("C2:C4"), range("H7:H1048576")]);
    expect(workbook.locateCells(anchor, { kind: "validation", validation: "same", scope: range("C3:H9") }))
      .toEqual([range("C3:C4"), range("H7:H9")]);
    expect(workbook.locateCells({ sheetId, row: 2, column: 10 }, { kind: "validation", validation: "same" }))
      .toEqual([range("K3:K4"), range("K7")]);
    expect(workbook.locateCells({ ...anchor, row: 0 }, { kind: "validation", validation: "same" })).toEqual([]);
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

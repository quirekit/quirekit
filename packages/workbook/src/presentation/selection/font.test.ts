import { expect, it } from "vitest";
import { parseWorkbookRange } from "../../model/range";
import { openWorkbook } from "../../session/session";
import type { WorkbookAppearance } from "../types";
import { indexWorkbookStyleDeltas } from "./deltas";

const sheetId = "report";
/** @param address - A1 selection. @returns The physical worksheet range. */
const range = (address: string) => parseWorkbookRange(sheetId, address);
const plain = { fontFamily: "Arial", fontSize: 11, bold: false, italic: false, underline: false,
  strike: false, color: null, background: null };

it("counts whole rows and columns, including explicit styles that cover inherited formats", async () => {
  const appearance: WorkbookAppearance = {
    styles: [{}, { fontFamily: "Calibri", fontSize: 16, color: "#123456", bold: true },
      { fontFamily: "Calibri", fontSize: 16, color: "#abcdef", background: "#f8f0ee" }],
    sheets: new Map([[sheetId, {
      showGridlines: true, rows: new Map([[2, { style: 1 }]]),
      columns: [{ first: 0, last: 1, style: 1 }, { first: 1, last: 1 }],
      cellStyles: { 0: { 1: 1 }, 1: { 0: 2 }, 2: { 3: 2 } }, merges: [range("C3:D3")]
    }]])
  };
  const workbook = await openWorkbook({
    id: "fonts", name: "Fonts", revision: 0, version: 1, sheets: [{ id: sheetId, name: "Report", cells: [] }]
  }, { appearance });
  try {
    const strong = { ...plain, fontFamily: "Calibri", fontSize: 16, color: "#123456", bold: true };
    expect(workbook.readSelectionFont(range("A1:B1"))).toEqual(strong);
    expect(workbook.readSelectionFont(range("B1:B2"))).toMatchObject({ fontFamily: undefined, fontSize: undefined,
      bold: undefined, color: undefined, background: null });
    expect(workbook.readSelectionFont(range("A1:A2"))).toMatchObject({ fontFamily: "Calibri", fontSize: 16,
      bold: undefined, color: undefined, background: undefined });
    expect(workbook.readSelectionFont(range("C3:D3"))).toEqual(strong);
    expect(workbook.readSelectionFont(range("A4:A1048576"))).toEqual(strong);
    expect(workbook.readSelectionFont(range("B4:XFD1048576"))).toEqual(plain);
    expect(workbook.readSelectionFont(range("A1:XFD1048576"))?.fontFamily).toBeUndefined();
    expect(workbook.readSelectionFont(range("A1:A3"), [0, 1])).toEqual(strong);
    expect(workbook.readSelectionFont(range("A1:A3"), [0, 1, 2])).toBeNull();
    expect(workbook.readSelectionFont(range("A2"))?.color).toBe("#ABCDEF");

    const edit = workbook.prepare({ operationId: "font-selection", baseRevision: 0, commands: [
      { name: "setCellFormat", target: range("A1:A2"), params: { fontSize: 18, bold: true, color: null, background: null } }
    ] });
    await workbook.commit(edit.id);
    expect(workbook.readSelectionFont(range("A1:A2"))).toEqual({ ...strong, fontSize: 18, color: null });
    await workbook.undo("undo-font-selection");
    expect(workbook.readSelectionFont(range("A1:A2"))?.bold).toBeUndefined();
    await workbook.redo("redo-font-selection");
    expect(workbook.readSelectionFont(range("A1:A2"))?.bold).toBe(true);
  } finally { await workbook.close(); }
});

it("uses one aggregate for a covered sparse branch and skips disjoint points", () => {
  const points = Array.from({ length: 4096 }, (_, row) => ({ row, column: row % 16, totals: row % 2 ? 1 : -1 }));
  let additions = 0;
  const read = indexWorkbookStyleDeltas(sheetId, points, () => 0, (left, right) => {
    additions++;
    return left + right;
  })!;
  additions = 0;
  expect(read(range("A1:XFD1048576"), 0)).toBe(0);
  expect(additions).toBe(1);
  expect(read(range("Q1:XFD1048576"), 0)).toBe(0);
  expect(additions).toBe(1);
  expect(read(range("B2:B2"), 0)).toBe(1);
  expect(additions).toBe(2);
});

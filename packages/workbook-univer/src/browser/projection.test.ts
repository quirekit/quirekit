// @vitest-environment happy-dom

import { Univer } from "@univerjs/core";
import { FUniver } from "@univerjs/core/facade";
import { UniverSheetsPlugin } from "@univerjs/sheets";
import "@univerjs/sheets/facade";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";
import { createGridProjection } from "./projection";
import { requiresGridProjection } from "./presentation/view/geometry";

it("projects format and recalculated value together when one transaction changes a formula dependency", async () => {
  const session = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Workbook", sheets: [
    { id: "sheet", name: "Sheet", cells: [
      { row: 0, column: 0, input: { kind: "value", value: 0.25 } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=A1*2" } }
    ] }
  ] }, { calculation: openUniverWorkbookCalculation });
  const univer = new Univer();
  try {
    univer.registerPlugin(UniverSheetsPlugin);
    const snapshot = vi.fn(() => { throw new Error("The native grid should read the sparse worksheet projection."); });
    const projection = createGridProjection({
      parent: document.createElement("div"), workbook: { ...session, snapshot },
      onSelection: vi.fn(), onEdit: vi.fn(), onHistory: vi.fn(), onError: vi.fn()
    }, FUniver.newAPI(univer));
    session.subscribe(projection.apply);
    const formula = projection.workbook.getActiveSheet().getRange("B1");
    expect(formula.getValue()).toBe(0.5);
    expect(snapshot).not.toHaveBeenCalled();
    const candidate = session.prepare({ operationId: "style-with-recalculation", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange("sheet", "A1"), params: { cells: [[{ kind: "value", value: 0.4 }]] } },
      { name: "setCellFormat", target: parseWorkbookRange("sheet", "B1"), params: { numberFormat: "0.00%" } }
    ] });
    await session.commit(candidate.id);
    expect(formula.getValue()).toBe(0.8);
    expect(formula.getCellStyleData()?.n?.pattern).toBe("0.00%");
    await session.undo("undo-style-with-recalculation");
    expect(formula.getValue()).toBe(0.5);
    expect(formula.getCellStyleData()?.n?.pattern).toBeUndefined();

    const replacement = session.prepare({ operationId: "replace-formula", baseRevision: session.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("sheet", "B1"), params: { value: "recorded" } }
    ] });
    await session.commit(replacement.id);
    expect(formula.getValue()).toBe("recorded");
    await session.undo("restore-formula");
    expect(formula.getValue()).toBe(0.5);
  } finally {
    univer.dispose();
    await session.close();
  }
});

it("replays native styles on sorted cells and styled blanks, without replacing the workbook projection", async () => {
  const appearance = { styles: [{}, { background: "#F5B942" }], sheets: new Map([["sheet", {
    rows: new Map(), columns: [], merges: [], showGridlines: true, cellStyles: { 2: { 0: 1, 2: 1 } }
  }]]) };
  const session = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Workbook", sheets: [
    { id: "sheet", name: "Sheet", cells: ["Name", "Alpha", "Beta"].map((value, row) => ({ row, column: 0, input: { kind: "value", value } })),
      formats: [1, 2].map(row => ({ row, column: 2, format: { bold: true } })) }
  ] }, { appearance });
  const univer = new Univer();
  try {
    univer.registerPlugin(UniverSheetsPlugin);
    const { readPresentation, ...customSession } = session;
    const projection = createGridProjection({ parent: document.createElement("div"), workbook: customSession,
      appearance, onSelection: vi.fn(), onEdit: vi.fn(), onHistory: vi.fn(), onError: vi.fn() }, FUniver.newAPI(univer));
    const applied: boolean[] = [];
    session.subscribe(event => { applied.push(!requiresGridProjection(event) && projection.apply(event)); });
    const grid = projection.workbook.getActiveSheet();
    const candidate = session.prepare({ operationId: "sort-format", baseRevision: 0, commands: [
      { name: "sortRows", target: parseWorkbookRange("sheet", "A1:C3"), params: { header: true, keys: [{ column: "A", direction: "desc" }] } }
    ] });
    await session.commit(candidate.id);
    expect(applied).toEqual([true]);
    expect(grid.getRange("A2").getValue()).toBe("Beta");
    expect(grid.getRange("A2").getCellStyleData()?.bg?.rgb).toBe("#F5B942");
    expect(grid.getRange("A3").getCellStyleData()?.bg?.rgb).toBeUndefined();
    expect(grid.getRange("C2").getCellStyleData()).toMatchObject({ bg: { rgb: "#F5B942" }, bl: 1 });
    expect(grid.getRange("C3").getCellStyleData()?.bg?.rgb).toBeUndefined();
    await session.undo("undo-sort-format");
    expect(applied).toEqual([true, true]);
    expect(grid.getRange("A2").getValue()).toBe("Alpha");
    expect(grid.getRange("C3").getCellStyleData()).toMatchObject({ bg: { rgb: "#F5B942" }, bl: 1 });
  } finally { univer.dispose(); await session.close(); }
});

it("refreshes the displayed cross-sheet subtotals on hiding, filtering and undo without taking a snapshot", async () => {
  const session = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Workbook", sheets: [
    { id: "orders", name: "Orders", cells: ["Amount", 10, 20, 30].map((value, row) => ({
      row, column: 0, input: { kind: "value", value }
    })) },
    { id: "totals", name: "Totals", cells: [9, 109].map((mode, row) => ({
      row, column: 0, input: { kind: "formula", formula: `=SUBTOTAL(${mode},Orders!A2:A4)` }
    })) }
  ] }, { calculation: openUniverWorkbookCalculation });
  const univer = new Univer();
  try {
    univer.registerPlugin(UniverSheetsPlugin);
    const snapshot = vi.fn(() => { throw new Error("Visibility changes must not remount the grid."); });
    const projection = createGridProjection({
      parent: document.createElement("div"), workbook: { ...session, snapshot },
      onSelection: vi.fn(), onEdit: vi.fn(), onHistory: vi.fn(), onError: vi.fn()
    }, FUniver.newAPI(univer));
    const applied: boolean[] = [];
    session.subscribe(event => { applied.push(!requiresGridProjection(event) && projection.apply(event)); });
    const grid = projection.workbook.getSheetBySheetId("totals")!;
    /** @returns Committed values in the native sheet, including and excluding manually hidden rows. */
    const totals = () => ["A1", "A2"].map(cell => grid.getRange(cell).getValue());
    expect(totals()).toEqual([60, 60]);
    await session.commit(session.prepare({ operationId: "hide", baseRevision: 0, commands: [
      { name: "setWorksheetDimension", target: parseWorkbookRange("orders", "A2"), params: { axis: "row", hidden: true } }
    ] }).id);
    expect(totals()).toEqual([60, 50]);
    await session.commit(session.prepare({ operationId: "filter", baseRevision: 1, commands: [
      { name: "setWorksheetFilter", target: parseWorkbookRange("orders", "A1:A4"),
        params: { columns: [{ column: "A", rule: { kind: "values", values: ["10", "30"], blanks: false } }] } }
    ] }).id);
    expect(totals()).toEqual([40, 30]);
    await session.undo("remove-filter");
    expect(totals()).toEqual([60, 50]);
    await session.undo("show");
    expect(totals()).toEqual([60, 60]);
    expect(applied).toEqual([true, true, true, true]);
    expect(snapshot).not.toHaveBeenCalled();
  } finally { univer.dispose(); await session.close(); }
});

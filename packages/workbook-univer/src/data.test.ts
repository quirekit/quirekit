import { FormulaDataModel } from "@univerjs/engine-formula";
import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookRows, type WorkbookAppearance, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "./calculation";

const target = parseWorkbookRange("orders", "A1:E6");
const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "ledger", name: "Ledger", sheets: [
    { id: "orders", name: "Orders", cells: [
      ...["订单", "金额", "地区", "本行公式", "固定引用"].map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })),
      ...[
        ["0007", 20, "B"], ["0008", 1, "B"], ["0009", 5, "B"], ["0010", 20, "A"], ["0011", 40, "C"]
      ].flatMap(([id, amount, group], index) => {
        const row = index + 1;
        return [
          ...[id!, amount!, group!].map((value, column) => ({ row, column, input: { kind: "value" as const, value } })),
          { row, column: 3, input: { kind: "formula" as const, formula: `=B${row + 1}*2` } },
          { row, column: 4, input: { kind: "formula" as const, formula: "=$B$2" } }
        ];
      })
    ],
    formats: [{ row: 1, column: 4, format: { bold: true } }] },
    { id: "summary", name: "Summary", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=Orders!B2" } },
      { row: 1, column: 0, input: { kind: "formula", formula: "=SUBTOTAL(9,Orders!B2:B6)" } },
      { row: 2, column: 0, input: { kind: "formula", formula: "=SUBTOTAL(109,Orders!B2:B6)" } }
    ] }
  ]
};
const appearance: WorkbookAppearance = {
  styles: [{}, { background: "#DDEBDD" }],
  sheets: new Map([["orders", { rows: new Map([[1, { size: 44 }], [2, { hidden: true }]]),
    cellStyles: { 1: { 1: 1, 4: 1 } }, columns: [], merges: [], showGridlines: true }]])
};

/** @param workbook - Session under test. @param operationId - Named revision. @param commands - Validated edit request. @returns The receipt. */
async function apply(workbook: WorkbookSession, operationId: string, ...commands: WorkbookCommandCall[]) {
  return workbook.commit(workbook.prepare({ operationId, baseRevision: workbook.revision, commands }).id);
}

it("sorts full records stably around a hidden row and reanchors formulas and source styles", async () => {
  const workbook = await openWorkbook(seed, { appearance, calculation: openUniverWorkbookCalculation });
  /** @param row - Body position. @param column - Field position. @returns Authored and rendered cell data. */
  const cell = (row: number, column: number) => workbook.readCell({ sheetId: "orders", row, column });
  try {
    const receipt = await apply(workbook, "sort", { name: "sortRows", target, params: {
      header: true, keys: [{ column: "B", direction: "asc" }, { column: "C", direction: "asc" }]
    } });
    expect(receipt.sortedRanges).toEqual([parseWorkbookRange("orders", "A2:E6")]);
    expect([1, 2, 3, 4, 5].map(row => cell(row, 0).input)).toMatchObject(
      ["0009", "0008", "0010", "0007", "0011"].map(value => ({ value }))
    );
    expect(cell(1, 3)).toMatchObject({ input: { formula: "=B2*2" }, result: { value: 10 } });
    expect(cell(4, 4)).toMatchObject({ input: { formula: "=$B$2" }, result: { value: 5 } });
    expect(workbook.readCell({ sheetId: "summary", row: 0, column: 0 })).toMatchObject({ input: { formula: "=Orders!B2" }, result: { value: 5 } });
    expect(workbook.readFormat({ sheetId: "orders", row: 1, column: 1 }).background).toBeUndefined();
    expect(workbook.readFormat({ sheetId: "orders", row: 4, column: 4 })).toMatchObject({ background: "#DDEBDD", bold: true });
    await workbook.undo("restore-order");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
    expect(workbook.snapshot().positionEdits).toBeUndefined();
    await workbook.redo("repeat-order");
    expect(cell(4, 0).input).toMatchObject({ value: "0007" });
  } finally { await workbook.close(); }
}, 15_000);

it("uses the native visibility mask in SUBTOTAL, reapplies explicitly and preserves manual hiding on clear", async () => {
  const workbook = await openWorkbook(seed, { appearance, calculation: openUniverWorkbookCalculation });
  /** @returns SUBTOTAL values with and without manually hidden rows. */
  const totals = () => [1, 2].map(row => workbook.readCell({ sheetId: "summary", row, column: 0 }).result);
  try {
    expect(totals()).toMatchObject([{ value: 86 }, { value: 85 }]);
    const receipt = await apply(workbook, "filter", { name: "setWorksheetFilter", target, params: { columns: [
      { column: "C", rule: { kind: "values", values: ["b"], blanks: false } }
    ] } });
    expect(receipt).toMatchObject({ changedCells: 0, filterEffects: [{ after: { hiddenRows: 2 } }] });
    expect(workbook.autoFilter("orders")?.hiddenRows).toEqual([4, 5]);
    expect(totals()).toMatchObject([{ value: 26 }, { value: 25 }]);
    await apply(workbook, "edit-filter-input", { name: "setCells", target: parseWorkbookRange("orders", "C5"),
      params: { cells: [[{ kind: "value", value: "B" }]] } });
    expect(totals()).toMatchObject([{ value: 26 }, { value: 25 }]);
    await apply(workbook, "reapply", { name: "reapplyWorksheetFilter", target, params: {} });
    expect(totals()).toMatchObject([{ value: 46 }, { value: 45 }]);
    await apply(workbook, "show-all", { name: "clearWorksheetFilter", target, params: {} });
    expect(totals()).toMatchObject([{ value: 86 }, { value: 85 }]);
    expect(workbook.autoFilter("orders")?.hiddenRows).toEqual([]);
    await workbook.undo("undo-clear");
    expect(workbook.autoFilter("orders")?.hiddenRows).toEqual([5]);
    expect(totals()).toMatchObject([{ value: 46 }, { value: 45 }]);
  } finally { await workbook.close(); }
}, 20_000);

it("calculates sparse visibility while retaining full worksheet bounds", async () => {
  const [orders, summary] = seed.sheets;
  const snapshot: WorkbookSnapshot = { ...seed, sheets: [orders!, { ...summary!, cells: [
    ...summary!.cells,
    { row: 3, column: 0, input: { kind: "formula", formula: "=ROWS(Orders!B:B)" } }
  ] }] };
  const denseScan = vi.spyOn(FormulaDataModel.prototype, "getHiddenRowsFiltered");
  try {
    const workbook = await openWorkbook(snapshot, { appearance, calculation: openUniverWorkbookCalculation });
    /** @returns The two SUBTOTAL modes and the physical extent of an entire column. */
    const totals = () => [1, 2, 3].map(row => workbook.readCell({ sheetId: "summary", row, column: 0 }).result);
    try {
      expect(totals()).toMatchObject([{ value: 86 }, { value: 85 }, { value: workbookRows }]);
      await apply(workbook, "overlap-hidden", { name: "setWorksheetFilter", target, params: {
        columns: [{ column: "C", rule: { kind: "values", values: ["A"], blanks: false } }]
      } });
      expect(totals()).toMatchObject([{ value: 20 }, { value: 20 }, { value: workbookRows }]);
      await apply(workbook, "change-visible", { name: "setCells", target: parseWorkbookRange("orders", "B5"), params: { value: 30 } });
      expect(totals()).toMatchObject([{ value: 30 }, { value: 30 }, { value: workbookRows }]);
      await workbook.undo("restore-value");
      await workbook.undo("clear-overlap");
      expect(totals()).toMatchObject([{ value: 86 }, { value: 85 }, { value: workbookRows }]);
      expect(denseScan).not.toHaveBeenCalled();
    } finally { await workbook.close(); }
  } finally { denseScan.mockRestore(); }
}, 20_000);

it("recalculates both SUBTOTAL modes when manual visibility changes independently of the filter", async () => {
  const workbook = await openWorkbook(seed, { appearance, calculation: openUniverWorkbookCalculation });
  /** @returns Totals including and excluding manually hidden rows. */
  const totals = () => [1, 2].map(row => workbook.readCell({ sheetId: "summary", row, column: 0 }).result);
  try {
    await apply(workbook, "show-source", { name: "setWorksheetDimension", target: parseWorkbookRange("orders", "B3"),
      params: { axis: "row", hidden: false } });
    expect(totals()).toMatchObject([{ value: 86 }, { value: 86 }]);
    await apply(workbook, "hide-first", { name: "setWorksheetDimension", target: parseWorkbookRange("orders", "B2"),
      params: { axis: "row", hidden: true } });
    expect(totals()).toMatchObject([{ value: 86 }, { value: 66 }]);
    await workbook.undo("undo-hide-first");
    expect(totals()).toMatchObject([{ value: 86 }, { value: 86 }]);
  } finally { await workbook.close(); }
}, 20_000);

it("recalculates SUBTOTAL with independent filter and outline masks", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  /** @returns Totals including and excluding folded rows. */
  const totals = () => [1, 2].map(row => workbook.readCell({ sheetId: "summary", row, column: 0 }).result);
  const details = parseWorkbookRange("orders", "A2:A3");
  try {
    await apply(workbook, "filter-region", { name: "setWorksheetFilter", target, params: {
      columns: [{ column: "C", rule: { kind: "values", values: ["B", "A"], blanks: false } }]
    } });
    expect(totals()).toMatchObject([{ value: 46 }, { value: 46 }]);
    await apply(workbook, "fold-detail",
      { name: "groupWorksheetAxis", target: details, params: { axis: "row" } },
      { name: "setWorksheetGroupCollapsed", target: details, params: { axis: "row", level: 1, collapsed: true } });
    expect(totals()).toMatchObject([{ value: 46 }, { value: 25 }]);
    expect(workbook.autoFilter("orders")?.hiddenRows).toEqual([5]);
    await workbook.undo("undo-fold-detail");
    expect(totals()).toMatchObject([{ value: 46 }, { value: 46 }]);
  } finally { await workbook.close(); }
}, 20_000);

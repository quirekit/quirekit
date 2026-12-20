import { FormulaCalculationSessionService } from "@univerjs/engine-formula";
import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "./index";

it.each([
  "=SUM(_xlfn.MAP(D2:D4,_xlfn.LAMBDA(x,x*2)))",
  "=SUM(_xlfn.MAP(D2:D4,_xlfn.LAMBDA(_xlpm.x,_xlpm.x*2)))",
  "=SUM(_xlfn.MAP(D2:D4,_xlfn.LAMBDA(_xlpm.x,_xlfn.LET(_xlpm.n,2,_xlpm.x*_xlpm.n))))"
])("recalculates imported closures without rewriting the cell source %s", async formula => {
  let writable = false;
  const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "lambda", name: "Orders", sheets: [
    { id: "orders", name: "订单", cells: [
      { row: 1, column: 3, input: { kind: "value", value: 1000 } },
      { row: 2, column: 3, input: { kind: "value", value: 250 } },
      { row: 3, column: 3, input: { kind: "value", value: 120 } },
      { row: 1, column: 7, input: { kind: "formula", formula } }
    ] }
  ] };
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation, isEditable: () => writable });
  const total = { sheetId: "orders", row: 1, column: 7 };
  const edit = { operationId: "source", baseRevision: 0, commands: [
    { name: "setCells", target: parseWorkbookRange("orders", "D2"), params: { value: 50 } }
  ] } as const;
  try {
    expect(book.readCell(total)).toMatchObject({ input: { formula }, result: { status: "value", value: 2740 } });
    expect(() => book.prepare(edit)).toThrow(/write permission/iu);
    writable = true;
    await book.commit(book.prepare(edit).id);
    expect(book.readCell(total).result).toEqual({ status: "value", value: 840 });
    await book.undo("undo");
    expect(book.readCell(total)).toMatchObject({ input: { formula }, result: { status: "value", value: 2740 } });
  } finally { await book.close(); }
});

it("describes executable formula functions and recalculates native prefixed formulas", async () => {
  const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "formula-help", name: "Functions", sheets: [
    { id: "sheet", name: "订单", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: '=_xlfn.XLOOKUP(2,{1,2},{10,20})' } },
      { row: 1, column: 0, input: { kind: "formula", formula: '=SUM(1,_xlfn.IFNA(NA(),9))' } }
    ] }
  ] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation, isEditable: () => false });
  const noEvaluator = await openWorkbook({ ...seed, sheets: [{ ...seed.sheets[0]!, cells: [] }] });
  try {
    const functions = workbook.formulaFunctions("zh-CN");
    expect(workbook.formulaFunctions("zh-CN")).toBe(functions);
    expect(functions.length).toBeGreaterThan(400);
    expect(functions.find(fn => fn.name === "XLOOKUP")).toMatchObject({
      category: "lookup", parameters: [expect.objectContaining({ name: "查找值", optional: false }), ...Array(5).fill(expect.anything())]
    });
    expect(functions.find(fn => fn.name === "COUNTIFS")?.parameters.slice(-2).map(parameter => parameter.repeatable)).toEqual([true, true]);
    expect(functions.find(fn => fn.name === "PI")?.parameters).toEqual([]);
    expect(functions.find(fn => fn.name === "FILTER")?.parameters.map(parameter => parameter.optional)).toEqual([false, false, true]);
    expect(functions.filter(fn => ["CUBEVALUE", "WEBSERVICE", "IMAGE", "GETPIVOTDATA"].includes(fn.name))).toEqual([]);
    expect(workbook.formulaFunctions("en-US").find(fn => fn.name === "XLOOKUP")?.parameters[0]?.name).toMatch(/lookup/i);
    expect(noEvaluator.formulaFunctions()).toEqual([]);
    expect(workbook.readCell({ sheetId: "sheet", row: 0, column: 0 }).result).toEqual({ status: "value", value: 20 });
    expect(workbook.readCell({ sheetId: "sheet", row: 1, column: 0 }).result).toEqual({ status: "value", value: 10 });
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); await noEvaluator.close(); }
});

it("evaluates and retains cross-sheet formulas through fill, literal edits and history", async () => {
  const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "ledger", name: "Ledger", sheets: [
    { id: "detail", name: "明细", cells: [
      { row: 1, column: 0, input: { kind: "value", value: "0007" } },
      { row: 1, column: 1, input: { kind: "value", value: 100 } },
      { row: 1, column: 2, input: { kind: "value", value: 60 } },
      { row: 2, column: 1, input: { kind: "value", value: 150 } },
      { row: 2, column: 2, input: { kind: "value", value: 90 } }
    ] },
    { id: "summary", name: "汇总", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=SUM('明细'!D2:D3)" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=1/0" } },
      { row: 0, column: 2, input: { kind: "formula", formula: "=TRUE()" } }
    ] }
  ] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const summary = { sheetId: "summary", row: 0, column: 0 };
  try {
    const fill = workbook.prepare({ operationId: "fill", baseRevision: 0, commands: [
      { name: "fillFormula", target: parseWorkbookRange("detail", "D2:D3"), params: { anchor: "D2", formula: "=B2-$C2" } }
    ] });
    expect(workbook.readCell(summary).result).toEqual({ status: "value", value: 0 });
    await workbook.commit(fill.id);
    expect(workbook.readCell(summary).result).toEqual({ status: "value", value: 100 });
    expect(workbook.readCell({ sheetId: "detail", row: 2, column: 3 }).input).toEqual({ kind: "formula", formula: "=B3-$C3" });
    const manual = workbook.prepare({ operationId: "manual", baseRevision: 1, commands: [
      { name: "setCells", target: parseWorkbookRange("detail", "C2"), params: { cells: [[{ kind: "value", value: 50 }]] } }
    ] });
    await workbook.commit(manual.id);
    expect(workbook.readCell(summary).result).toEqual({ status: "value", value: 110 });
    await workbook.undo("undo");
    expect(workbook.readCell(summary).result).toEqual({ status: "value", value: 100 });
    await workbook.redo("redo");
    expect(workbook.readCell(summary).result).toEqual({ status: "value", value: 110 });
    expect(workbook.readCell({ ...summary, column: 1 }).result).toEqual({ status: "error", code: "#DIV/0!" });
    expect(workbook.readCell({ ...summary, column: 2 }).result).toEqual({ status: "value", value: true });
    expect(workbook.readCell({ sheetId: "detail", row: 1, column: 0 }).result).toEqual({ status: "value", value: "0007" });
  } finally {
    await workbook.close();
  }
});

it("recalculates only the edited row and its cross-sheet dependents through undo and redo", async () => {
  const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "dependency-scope", name: "Ledger", sheets: [
    { id: "detail", name: "明细", cells: Array.from({ length: 32 }, (_, row) => [
      { row, column: 0, input: { kind: "value", value: row + 1 } as const },
      { row, column: 1, input: { kind: "formula", formula: `=A${row + 1}*2` } as const }
    ]).flat() },
    { id: "summary", name: "汇总", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=SUM('明细'!B1:B32)" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=A1+1" } }
    ] }
  ] };
  const progress = vi.spyOn(FormulaCalculationSessionService.prototype, "updateProgress");
  try {
    const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
    try {
      const total = { sheetId: "summary", row: 0, column: 0 };
      const otherRow = { sheetId: "detail", row: 31, column: 1 };
      expect(workbook.readCell(total).result).toEqual({ status: "value", value: 1056 });
      progress.mockClear();

      const edit = workbook.prepare({ operationId: "update-row", baseRevision: 0, commands: [
        { name: "setCells", target: parseWorkbookRange("detail", "A1"), params: { value: 10 } }
      ] });
      await workbook.commit(edit.id);
      expect(workbook.readCell(total).result).toEqual({ status: "value", value: 1074 });
      expect(workbook.readCell({ ...total, column: 1 }).result).toEqual({ status: "value", value: 1075 });
      expect(workbook.readCell(otherRow).result).toEqual({ status: "value", value: 64 });
      expect(Math.max(...progress.mock.calls.map(([state]) => state.totalFormulasToCalculate))).toBe(3);

      progress.mockClear();
      await workbook.undo("undo-row");
      expect(workbook.readCell(total).result).toEqual({ status: "value", value: 1056 });
      await workbook.redo("redo-row");
      expect(workbook.readCell(total).result).toEqual({ status: "value", value: 1074 });
      expect(Math.max(...progress.mock.calls.map(([state]) => state.totalFormulasToCalculate))).toBe(3);
    } finally { await workbook.close(); }
  } finally { progress.mockRestore(); }
});

it("uses the native scalar error for image references and calculates again after replacing the image", async () => {
  const photo = { id: "photo", mimeType: "image/png",
    data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII=" } as const;
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "image", name: "Images", imageAssets: [photo], sheets: [
    { id: "sheet", name: "Images", cells: [
      { row: 0, column: 0, input: { kind: "image", assetId: photo.id, alt: "Image caption" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=A1" } },
      { row: 0, column: 2, input: { kind: "formula", formula: "=ISERROR(A1)" } }
    ] }
  ] }, { calculation: openUniverWorkbookCalculation });
  try {
    const cell = { sheetId: "sheet", row: 0 };
    expect(workbook.readCell({ ...cell, column: 1 }).result).toEqual({ status: "error", code: "#VALUE!" });
    expect(workbook.readCell({ ...cell, column: 2 }).result).toEqual({ status: "value", value: true });
    const edit = workbook.prepare({ operationId: "replace-image", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange("sheet", "A1"), params: { cells: [[{ kind: "value", value: 42 }]] } }
    ] });
    await workbook.commit(edit.id);
    expect(workbook.readCell({ ...cell, column: 1 }).result).toEqual({ status: "value", value: 42 });
    expect(workbook.readCell({ ...cell, column: 2 }).result).toEqual({ status: "value", value: false });
  } finally { await workbook.close(); }
});

it("continues formatting and recalculating after its initial checkpoint is released", async () => {
  const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "initial-inputs", name: "Ledger", dateSystem: "1904", sheets: [
    { id: "sheet", name: "Ledger", cells: [
      { row: 0, column: 0, input: { kind: "value", value: 1 } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=A1+2" } }
    ] }
  ] };
  const opening = Proxy.revocable(seed, {});
  const calculation = await openUniverWorkbookCalculation(opening.proxy);
  opening.revoke();
  try {
    expect(calculation.formatResult?.({ status: "value", value: 1 }, "yyyy-mm-dd")).toBe("1904-01-02");
    await calculation.apply([{ address: { sheetId: "sheet", row: 0, column: 0 },
      before: { kind: "value", value: 1 }, after: { kind: "value", value: 5 } }]);
    expect(calculation.read({ sheetId: "sheet", row: 0, column: 1 })).toEqual({ status: "value", value: 7 });
  } finally { calculation.close(); }
});

it("replaces a numeric subrange and its dependent native formulas atomically on commit, undo and redo", async () => {
  const source: WorkbookSnapshot = { version: 1, id: "book", name: "Amounts", revision: 0, sheets: [
    { id: "values", name: "明细", cells: Array.from({ length: 20 }, (_, column) =>
      ({ row: 1, column, input: { kind: "value", value: column + 1 } })) },
    { id: "total", name: "汇总", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=SUM('明细'!A2:T2)" } }] }
  ] };
  const workbook = await openWorkbook(source, { calculation: openUniverWorkbookCalculation });
  try {
    const observations: unknown[] = [];
    workbook.subscribe(event => {
      observations.push([event.receipt.changedCells, event.changes.length,
        workbook.readCell({ sheetId: "total", row: 0, column: 0 }).result]);
    });
    await workbook.transformNumbers!({ operationId: "scale", baseRevision: 0, operation: "multiply", operand: -2,
      target: parseWorkbookRange("values", "D2:F2") });
    await workbook.undo("undo");
    await workbook.redo("redo");
    expect(observations).toEqual([165, 210, 165].map(value => [3, 0, { status: "value", value }]));
    expect(workbook.snapshot().sheets[0]!.cells.slice(2, 7).map(cell => cell.input))
      .toEqual([3, -8, -10, -12, 7].map(value => ({ kind: "value", value })));
  } finally { await workbook.close(); }
});

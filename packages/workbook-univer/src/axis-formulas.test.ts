import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { openUniverWorkbookCalculation } from "./calculation";

// Each test starts a Univer calculation; the first also loads Univer, which takes over 5 s without a transform cache.
vi.setConfig({ testTimeout: 20_000 });

const seed: WorkbookSnapshot = {
  version: 1, id: "order-book", name: "Orders", revision: 0,
  sheets: [
    { id: "orders", name: "收 款", cells: [
      { row: 1, column: 0, input: { kind: "value", value: 10 } },
      { row: 1, column: 1, input: { kind: "formula", formula: "=SUM($A$2 : A4)" } },
      { row: 2, column: 0, input: { kind: "value", value: 20 } },
      { row: 3, column: 0, input: { kind: "value", value: 30 } },
      { row: 3, column: 1, input: { kind: "formula", formula: '=IF(A4>0,"A4","")' } }
    ] },
    { id: "summary", name: "汇总", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "='收 款'!$A$3*2" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=SUM('收 款'!$A:$A)" } },
      { row: 0, column: 2, input: { kind: "formula", formula: "=SUM('收 款'!$4:4)" } }
    ] }
  ]
};

it("rewrites ranges, deleted references, full axes, mixed references, and formula text across sheets", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const other = { sheetId: "summary", row: 0, column: 0 };
  const totals = { sheetId: "orders", row: 1, column: 1 };
  try {
    const insert = workbook.prepare({ operationId: "insert", baseRevision: 0, commands: [
      { name: "insertRows", target: parseWorkbookRange("orders", "A3"), params: {} }
    ] });
    await workbook.commit(insert.id);
    expect(workbook.readCell(totals).input).toEqual({ kind: "formula", formula: "=SUM($A$2 : A5)" });
    expect(workbook.readCell({ ...totals, row: 4 }).input).toEqual({ kind: "formula", formula: '=IF(A5>0,"A4","")' });
    expect(workbook.readCell(other)).toMatchObject({ input: { formula: "='收 款'!$A$4*2" }, result: { value: 40 } });
    expect(workbook.readCell({ ...other, column: 1 }).input).toMatchObject({ formula: "=SUM('收 款'!$A:$A)" });
    expect(workbook.readCell({ ...other, column: 2 }).input).toMatchObject({ formula: "=SUM('收 款'!$5:5)" });
    const remove = workbook.prepare({ operationId: "remove", baseRevision: 1, commands: [
      { name: "deleteRows", target: parseWorkbookRange("orders", "A4"), params: {} }
    ] });
    await workbook.commit(remove.id);
    expect(workbook.readCell(other)).toMatchObject({ input: { formula: "=#REF!*2" }, result: { status: "error", code: "#REF!" } });
    expect(workbook.readCell(totals).input).toMatchObject({ formula: "=SUM($A$2 : A4)" });
    const column = workbook.prepare({ operationId: "insert-column", baseRevision: 2, commands: [
      { name: "insertColumns", target: parseWorkbookRange("orders", "A1"), params: {} }
    ] });
    await workbook.commit(column.id);
    expect(workbook.readCell({ ...other, column: 1 })).toMatchObject({ input: { formula: "=SUM('收 款'!$B:$B)" }, result: { value: 40 } });
    await workbook.undo("undo-column");
    await workbook.undo("undo-remove");
    expect(workbook.readCell(other).result).toMatchObject({ value: 40 });
    await workbook.undo("undo-insert");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
  } finally { await workbook.close(); }
});

it("rejects structural drafts that would rewrite a formula outside the caller's write scope", async () => {
  const workbook = await openWorkbook(seed, {
    calculation: openUniverWorkbookCalculation,
    authorizeWrite: scopes => scopes.every(scope => scope.sheetId === "orders")
  });
  try {
    expect(() => workbook.prepare({ operationId: "insert", baseRevision: 0, commands: [
      { name: "insertRows", target: parseWorkbookRange("orders", "A2"), params: {} }
    ] })).toThrow(/permission/iu);
    expect(workbook.snapshot()).toEqual(seed);
  } finally { await workbook.close(); }
});

it("relocates only references wholly inside the shifted cell lanes", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const target = parseWorkbookRange("orders", "A3");
  const external = { sheetId: "summary", row: 0, column: 0 };
  const inside = { sheetId: "orders", row: 1, column: 1 };
  try {
    const insert = workbook.prepare({ operationId: "insert-cells", baseRevision: 0, commands: [
      { name: "insertCells", target, params: { direction: "down" } }
    ] });
    await workbook.commit(insert.id);
    expect(workbook.readCell(inside).input).toMatchObject({ formula: "=SUM($A$2 : A5)" });
    expect(workbook.readCell({ ...inside, row: 3 }).input).toMatchObject({ formula: '=IF(A5>0,"A4","")' });
    expect(workbook.readCell(external)).toMatchObject({ input: { formula: "='收 款'!$A$4*2" }, result: { value: 40 } });
    expect(workbook.readCell({ ...external, column: 1 }).input).toMatchObject({ formula: "=SUM('收 款'!$A:$A)" });
    expect(workbook.readCell({ ...external, column: 2 }).input).toMatchObject({ formula: "=SUM('收 款'!$4:4)" });
    const remove = workbook.prepare({ operationId: "delete-cells", baseRevision: 1, commands: [
      { name: "deleteCells", target: parseWorkbookRange("orders", "A4"), params: { direction: "up" } }
    ] });
    await workbook.commit(remove.id);
    expect(workbook.readCell(external)).toMatchObject({ input: { formula: "='收 款'!#REF!*2" }, result: { status: "error", code: "#REF!" } });
    expect(workbook.readCell(inside).input).toMatchObject({ formula: "=SUM($A$2 : A4)" });
    const repeat = workbook.prepare({ operationId: "shift-after-broken-reference", baseRevision: 2, commands: [
      { name: "insertCells", target, params: { direction: "down" } }
    ] });
    await workbook.commit(repeat.id);
    expect(workbook.readCell(external)).toMatchObject({ input: { formula: "='收 款'!#REF!*2" }, result: { status: "error", code: "#REF!" } });
    await workbook.undo("undo-repeat-cells");
    await workbook.undo("undo-delete-cells");
    await workbook.undo("undo-insert-cells");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
  } finally { await workbook.close(); }
});

it("checks off-strip formula edits even on the same worksheet", async () => {
  const workbook = await openWorkbook(seed, {
    calculation: openUniverWorkbookCalculation,
    authorizeWrite: scopes => !scopes.some(scope => scope.sheetId === "orders" && scope.startColumn <= 1 && scope.endColumn >= 1)
  });
  try {
    expect(() => workbook.prepare({ operationId: "protected-cell-shift", baseRevision: 0, commands: [
      { name: "insertCells", target: parseWorkbookRange("orders", "A3"), params: { direction: "down" } }
    ] })).toThrow(/permission/iu);
    expect(workbook.snapshot()).toEqual(seed);
  } finally { await workbook.close(); }
});

it("moves overlapping whole rows, follows complete cross-sheet references and recovers overwritten inputs on undo", async () => {
  const original: WorkbookSnapshot = { ...seed, sheets: [
    { ...seed.sheets[0]!, cells: [...seed.sheets[0]!.cells, { row: 4, column: 0, input: { kind: "value", value: 99 } }] },
    { ...seed.sheets[1]!, cells: [...seed.sheets[1]!.cells,
      { row: 0, column: 3, input: { kind: "formula", formula: "='收 款'!A5" } }] }
  ] };
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const command = { name: "moveRows", target: parseWorkbookRange("orders", "A3:A4"), params: { destination: 4 } };
  try {
    expect(() => workbook.prepare({ operationId: "replace-required", baseRevision: 0, commands: [command] }))
      .toThrow(/目标|destination/iu);
    expect(workbook.revision).toBe(0);
    const move = workbook.prepare({ operationId: "move-overlap", baseRevision: 0,
      commands: [{ ...command, params: { ...command.params, replace: true } }] });
    await workbook.commit(move.id);
    expect(workbook.readCell({ sheetId: "orders", row: 2, column: 0 }).input).toBeNull();
    expect(workbook.readCell({ sheetId: "orders", row: 3, column: 0 }).input).toMatchObject({ value: 20 });
    expect(workbook.readCell({ sheetId: "orders", row: 4, column: 1 }).input).toMatchObject({ formula: '=IF(A5>0,"A4","")' });
    expect(workbook.readCell({ sheetId: "orders", row: 1, column: 1 })).toMatchObject({ input: { formula: "=SUM($A$2 : A4)" }, result: { value: 30 } });
    const summary = { sheetId: "summary", row: 0, column: 0 };
    expect(workbook.readCell(summary)).toMatchObject({ input: { formula: "='收 款'!$A$4*2" }, result: { value: 40 } });
    expect(workbook.readCell({ ...summary, column: 2 }).input).toMatchObject({ formula: "=SUM('收 款'!$5:5)" });
    expect(workbook.readCell({ ...summary, column: 3 })).toMatchObject({ input: { formula: "=#REF!" }, result: { code: "#REF!" } });
    await workbook.undo("undo-overlapping-move");
    expect(workbook.snapshot().sheets).toEqual(original.sheets);
    await workbook.redo("redo-overlapping-move");
    expect(workbook.readCell({ ...summary, column: 3 }).result).toMatchObject({ code: "#REF!" });
  } finally { await workbook.close(); }
});

it("inserts the captured whole rows inside their source and translates formulas after the structural shift", async () => {
  const original: WorkbookSnapshot = { ...seed, sheets: [
    { ...seed.sheets[0]!, cells: [...seed.sheets[0]!.cells,
      { row: 2, column: 1, input: { kind: "formula", formula: "=A3+$A$4" } }],
      formats: [{ row: 2, column: 3, format: { bold: true } }] }, seed.sheets[1]!
  ] };
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  try {
    const before = workbook.snapshot().sheets;
    const candidate = workbook.prepare({ operationId: "copy-inside-source", baseRevision: 0, commands: [
      { name: "insertCopiedRows", target: parseWorkbookRange("orders", "A4"), params: { source: { range: "A3:A4" } } }
    ] });
    await workbook.commit(candidate.id);
    const cell = { sheetId: "orders", row: 3, column: 1 };
    expect(workbook.readCell(cell)).toMatchObject({ input: { formula: "=A4+$A$6" }, result: { value: 50 } });
    expect(workbook.readCell({ ...cell, row: 4 }).input).toMatchObject({ formula: '=IF(A5>0,"A4","")' });
    expect(workbook.readCell({ ...cell, row: 5 }).input).toMatchObject({ formula: '=IF(A6>0,"A4","")' });
    expect(workbook.readFormat({ ...cell, column: 3 })).toMatchObject({ bold: true });
    expect(workbook.readCell({ sheetId: "summary", row: 0, column: 1 }).result).toMatchObject({ value: 110 });
    await workbook.undo("undo-insert-copy");
    expect(workbook.snapshot().sheets).toEqual(before);
    await workbook.redo("redo-insert-copy");
    expect(workbook.readCell(cell).input).toMatchObject({ formula: "=A4+$A$6" });
  } finally { await workbook.close(); }
});

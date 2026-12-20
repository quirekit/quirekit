import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCell, type WorkbookRange, type WorkbookSnapshot } from "../index";

const sheetId = "orders";
const seed: WorkbookSnapshot = {
  id: "fill-example", name: "Orders", revision: 0, version: 1,
  sheets: [{ id: sheetId, name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 2 } },
    { row: 1, column: 0, input: { kind: "value", value: 4 } },
    { row: 2, column: 0, input: { kind: "value", value: 9 } },
    { row: 0, column: 1, input: { kind: "value", value: "PO-007" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=$A1*2" } },
    { row: 1, column: 1, input: { kind: "value", value: "keep" } }
  ], formats: [
    { row: 0, column: 1, format: { bold: true } }, { row: 1, column: 1, format: { italic: true } }
  ], hyperlinks: [{ row: 1, column: 1, hyperlink: { target: { kind: "external", href: "https://example.invalid/orders" } } }] }]
};

/** @param cell - Literal cell input. @returns Its value in a range assertion. */
function value(cell: WorkbookCell | null) { return cell?.kind === "value" ? cell.value : null; }

it("extends a numeric trend while authorizing only destination cells", async () => {
  const writes = [parseWorkbookRange(sheetId, "A4:A6")];
  const authorizeWrite = vi.fn((ranges: readonly WorkbookRange[]) => ranges.every(range => range.startRow >= 3));
  const workbook = await openWorkbook(seed, { authorizeWrite });
  const target = parseWorkbookRange(sheetId, "A1:A6");
  try {
    const plan = workbook.prepare({ operationId: "series", baseRevision: 0,
      commands: [{ name: "fillCells", target, params: { direction: "down", sourceLength: 3, mode: "series" } }] });
    expect(plan.changedCells).toBe(3);
    await workbook.commit(plan.id);
    expect(authorizeWrite).toHaveBeenLastCalledWith(writes);
    expect(workbook.readRange(target).cells.map(cell => value(cell.input))).toEqual([2, 4, 9, 12, 15.5, 19]);
    await workbook.undo("undo-series");
    expect(workbook.readRange(target).cells.map(cell => value(cell.input))).toEqual([2, 4, 9, null, null, null]);
  } finally { await workbook.close(); }
});

it("keeps destination formatting or contents as requested and translates formulas from their own row", async () => {
  const translate = vi.fn((_formula: string, rows: number, _columns: number) => "=$A" + (rows + 1) + "*2");
  const workbook = await openWorkbook(seed, { calculation: async () => ({
    async apply() {}, read: () => ({ status: "unavailable" }), translate, close() {}
  }) });
  const target = parseWorkbookRange(sheetId, "B1:C4");
  try {
    expect(() => workbook.prepare({ operationId: "protected-content", baseRevision: 0,
      commands: [{ name: "fillCells", target, params: { direction: "down", sourceLength: 1, mode: "copy" } }] })).toThrow(/existing/iu);
    const plan = workbook.prepare({ operationId: "contents", baseRevision: 0,
      commands: [{ name: "fillCells", target, params: { direction: "down", sourceLength: 1, mode: "withoutFormat", overwrite: true } }] });
    await workbook.commit(plan.id);
    const filled = workbook.readRange(target, { includeFormat: true }).cells;
    expect(filled.map(cell => value(cell.input))).toEqual(["PO-007", null, "PO-008", null, "PO-009", null, "PO-010", null]);
    expect(filled[2]!.format).toMatchObject({ italic: true });
    expect(filled[7]!.input).toEqual({ kind: "formula", formula: "=$A4*2" });
    expect(translate.mock.calls).toEqual([["=$A1*2", 1, 0], ["=$A1*2", 2, 0], ["=$A1*2", 3, 0]]);
    await workbook.undo("undo-contents");
    const formats = workbook.prepare({ operationId: "formats", baseRevision: workbook.revision,
      commands: [{ name: "fillCells", target, params: { direction: "down", sourceLength: 1, mode: "formats" } }] });
    await workbook.commit(formats.id);
    expect(workbook.readRange(target, { includeFormat: true }).cells[2]).toMatchObject({ input: { value: "keep" }, format: { bold: true } });
  } finally { await workbook.close(); }
});

it("replaces the latest fill against its original cells and keeps one reversible action", async () => {
  let writable = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: scopes => writable && scopes.every(scope => scope.startRow === 1) });
  const target = parseWorkbookRange(sheetId, "B1:B3");
  /** @returns Original or filled inputs, formats and links. */
  const read = () => workbook.readRange(target, { includeFormat: true }).cells
    .map(({ row, column, input, format }) => ({ input, format, link: workbook.readHyperlink({ sheetId, row, column }) }));
  const original = read();
  try {
    const drag = workbook.prepare({ operationId: "drag", baseRevision: 0, commands: [{ name: "fillCells", target,
      params: { direction: "down", sourceLength: 1, mode: "series", overwrite: true } }] });
    await workbook.commit(drag.id);
    const formats = { operationId: "formats", previousOperationId: "drag", baseRevision: 1, mode: "formats" } as const;
    writable = false;
    await expect(workbook.changeFillMode(formats)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.historyPosition?.()).toBe(1);
    writable = true;
    const receipt = await workbook.changeFillMode(formats);
    expect(await workbook.changeFillMode(formats)).toEqual(receipt);
    expect(workbook.historyPosition?.()).toBe(receipt.revision);
    expect(read()[1]).toMatchObject({ input: { value: "keep" }, format: { bold: true }, link: original[1]?.link });
    await workbook.changeFillMode({ operationId: "values", previousOperationId: "formats", baseRevision: receipt.revision, mode: "withoutFormat" });
    expect(read()[1]).toMatchObject({ input: { value: "PO-008" }, format: { italic: true } });
    const final = read();
    const position = workbook.historyPosition?.();
    expect(position).not.toBe(receipt.revision);
    await workbook.undo("undo-drag");
    expect(workbook.historyPosition?.()).toBe(0);
    expect(read()).toEqual(original);
    expect(workbook.history()).toEqual({ undo: false, redo: true });
    await workbook.redo("redo-drag");
    expect(workbook.historyPosition?.()).toBe(position);
    expect(read()).toEqual(final);
    await expect(workbook.changeFillMode({ ...formats, operationId: "expired", baseRevision: workbook.revision }))
      .rejects.toMatchObject({ code: "operation-conflict" });
  } finally { await workbook.close(); }
});

it("restores the following filter and removes an undo action when its final cells match the original", async () => {
  const filter = parseWorkbookRange(sheetId, "A1:A2");
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: sheetId, name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "Amount" } },
    { row: 1, column: 0, input: { kind: "value", value: 2 } }
  ], autoFilter: { range: filter, columns: [], hiddenRows: [], followUsedRows: true } }] });
  try {
    const target = parseWorkbookRange(sheetId, "A2:A4");
    const fill = workbook.prepare({ operationId: "drag", baseRevision: 0, commands: [{ name: "fillCells", target,
      params: { direction: "down", sourceLength: 1, mode: "series", overwrite: true } }] });
    await workbook.commit(fill.id);
    const expanded = parseWorkbookRange(sheetId, "A1:A4");
    expect(workbook.autoFilter(sheetId)?.range).toEqual(expanded);
    const formats = await workbook.changeFillMode({ operationId: "formats", previousOperationId: "drag", baseRevision: 1, mode: "formats" });
    expect(workbook.autoFilter(sheetId)?.range).toEqual(filter);
    expect(formats.fillReverted).toBe(true);
    expect(workbook.history().undo).toBe(false);
    expect(workbook.historyPosition?.()).toBe(0);
    await workbook.changeFillMode({ operationId: "copy", previousOperationId: "formats", baseRevision: formats.revision, mode: "copy" });
    expect(workbook.autoFilter(sheetId)?.range).toEqual(expanded);
    await workbook.undo("undo-fill");
    expect(workbook.autoFilter(sheetId)?.range).toEqual(filter);
    expect(workbook.history().undo).toBe(false);
  } finally { await workbook.close(); }
});

it("learns only from the dragged samples and fills the original blank cells as one action", async () => {
  const target = parseWorkbookRange(sheetId, "C1:C3");
  const reference = parseWorkbookRange(sheetId, "A1:C3");
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: sheetId, name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "0007" } },
    { row: 1, column: 0, input: { kind: "value", value: "0008" } },
    { row: 2, column: 0, input: { kind: "value", value: "0009" } },
    { row: 0, column: 1, input: { kind: "value", value: "华南" } },
    { row: 1, column: 1, input: { kind: "value", value: "华东" } },
    { row: 2, column: 1, input: { kind: "value", value: "华北" } },
    { row: 0, column: 2, input: { kind: "value", value: "0007-华南" } },
    { row: 1, column: 2, input: { kind: "value", value: "KEEP" } }
  ], formats: [{ row: 2, column: 2, format: { italic: true } }] }] }, {
    authorizeWrite: ranges => ranges.every(range => range.startColumn === 2 && range.endColumn === 2 && range.startRow > 0)
  });
  /** @returns All inputs and styles on the result column. */
  const read = () => workbook.readRange(target, { includeFormat: true }).cells;
  const original = read();
  try {
    const drag = workbook.prepare({ operationId: "drag", baseRevision: 0, commands: [{ name: "fillCells", target,
      params: { direction: "down", sourceLength: 1, mode: "copy", overwrite: true } }] });
    const receipt = await workbook.commit(drag.id);
    expect(read().map(cell => value(cell.input))).toEqual(["0007-华南", "0007-华南", "0007-华南"]);
    const result = await workbook.changeFillMode({ operationId: "examples", baseRevision: receipt.revision,
      previousOperationId: receipt.operationId, mode: "examples", reference });
    expect(result.revision).toBe(receipt.revision + 1);
    expect(read().map(cell => value(cell.input))).toEqual(["0007-华南", "KEEP", "0009-华北"]);
    expect(read()[2]?.format).toMatchObject({ italic: true });
    const request = { operationId: "generated", baseRevision: result.revision, previousOperationId: result.operationId, mode: "generated" } as const;
    await expect(workbook.changeFillMode({ ...request, values: [{ row: 1, column: 2, value: 20 }] }))
      .rejects.toHaveProperty("code", "permission-denied");
    await expect(workbook.changeFillMode({ ...request, values: [{ row: 2, column: 1, value: true }] }))
      .rejects.toHaveProperty("code", "permission-denied");
    expect(workbook.revision).toBe(result.revision);
    await workbook.changeFillMode({ ...request, values: [{ row: 2, column: 2, value: "=0009-华北" }] });
    expect(read()[2]).toMatchObject({ input: { kind: "value", value: "=0009-华北" }, format: { italic: true } });
    await workbook.undo("undo-fill");
    expect(read()).toEqual(original);
    expect(workbook.history()).toEqual({ undo: false, redo: true });
    await workbook.redo("redo-fill");
    expect(read().map(cell => value(cell.input))).toEqual(["0007-华南", "KEEP", "=0009-华北"]);
  } finally { await workbook.close(); }
});

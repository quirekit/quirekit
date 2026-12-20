import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookRange, type WorkbookSnapshot } from "../index";

const sheetId = "orders";
/** @param address - Physical A1 reference. @returns A range on the order list. */
const range = (address: string) => parseWorkbookRange(sheetId, address);
const original: WorkbookSnapshot = {
  id: "ordered-fill", name: "Orders", version: 1, revision: 0,
  sheets: [{ id: sheetId, name: "Orders", cells: [
    { row: 1, column: 0, input: { kind: "value", value: 10 } },
    { row: 2, column: 0, input: { kind: "value", value: 90 } },
    { row: 3, column: 0, input: { kind: "value", value: 20 } },
    { row: 4, column: 0, input: { kind: "value", value: 30 } },
    { row: 4, column: 1, input: { kind: "formula", formula: "=$A5*2" } }
  ], formats: [{ row: 4, column: 0, format: { bold: true } }],
    dimensions: { columns: [], rows: [{ first: 5, last: 5, hidden: true }] } }]
};

it("uses view order for progression, real coordinates for formulas and sorted physical intervals for authorization", async () => {
  const translate = vi.fn((_formula: string, row: number) => "=$A" + (row + 5) + "*2");
  let allowed = true;
  const authorizeWrite = vi.fn((areas: readonly WorkbookRange[]) => allowed && areas.every(area =>
    area.startRow === area.endRow && [1, 3].includes(area.startRow)));
  const book = await openWorkbook(original, { authorizeWrite, calculation: async () => ({
    async apply() {}, read: () => ({ status: "unavailable" }), translate, close() {}
  }) });
  const target = range("A2:B5");
  /** @returns Inputs in file order, including the unselected row between selected records. */
  const cells = () => book.readRange(target).cells.map(({ input }) => input?.kind === "formula" ? input.formula
    : input?.kind === "value" ? input.value : null);
  try {
    const params = { direction: "down", sourceLength: 1, mode: "series", visibleOnly: true, overwrite: true, rowOffsets: [3, 2, 0] };
    const drag = book.prepare({ operationId: "drag", baseRevision: 0, commands: [{ name: "fillCells", target, params }] });
    params.rowOffsets[0] = 1;
    await book.commit(drag.id);
    expect(cells()).toEqual([32, "=$A2*2", 90, null, 31, "=$A4*2", 30, "=$A5*2"]);
    expect(translate.mock.calls.map(call => call[1])).toEqual([-1, -3]);
    expect(authorizeWrite).toHaveBeenLastCalledWith([range("A2:B2"), range("A4:B4")]);
    await expect(book.changeFillMode({ operationId: "model", previousOperationId: "drag", baseRevision: 1,
      mode: "generated", values: [{ row: 2, column: 1, value: "outside" }] })).rejects.toThrow();
    await book.changeFillMode({ operationId: "copy", previousOperationId: "drag", baseRevision: 1, mode: "copy" });
    expect(cells()).toEqual([30, "=$A2*2", 90, null, 30, "=$A4*2", 30, "=$A5*2"]);
    allowed = false;
    await expect(book.undo("denied")).rejects.toMatchObject({ code: "permission-denied" });
    allowed = true;
    await book.undo("undo");
    expect(cells()).toEqual([10, null, 90, null, 20, null, 30, "=$A5*2"]);
    expect(book.history().undo).toBe(false);
    await book.redo("redo");
    expect(cells()).toEqual([30, "=$A2*2", 90, null, 30, "=$A4*2", 30, "=$A5*2"]);
  } finally { await book.close(); }
});

it("continues from the lower screen edge, and fills horizontally only along the listed records", async () => {
  const book = await openWorkbook(original);
  try {
    const params = { direction: "up", sourceLength: 2, mode: "series", visibleOnly: true, overwrite: true, rowOffsets: [3, 0, 2] };
    await book.commit(book.prepare({ operationId: "up", baseRevision: 0, commands: [{ name: "fillCells", target: range("A2:A5"), params }] }).id);
    await book.commit(book.prepare({ operationId: "right", baseRevision: 1, commands: [{ name: "fillCells", target: range("A2:B5"),
      params: { ...params, direction: "right", sourceLength: 1, mode: "copy" } }] }).id);
    expect(book.readRange(range("B2:B5")).cells.map(cell => cell.input)).toEqual([10, null, 20, 0].map(value => value === null ? null : { kind: "value", value }));
  } finally { await book.close(); }
});

it("rejects row aliases, hidden inputs, out-of-scope targets and missing samples before publication", async () => {
  const book = await openWorkbook(original);
  try {
    for (const extra of [{ rowOffsets: [1, 1] }, { rowOffsets: [2, 5] }, { rowOffsets: [4, 2] }, { rowOffsets: [0] },
      { rowOffsets: [1, 3], skipRowOffsets: [2] }, { rowOffsets: [2, 1], visibleOnly: false }, { rowOffsets: [0, 3], sourceLength: 2 }]) {
      expect(() => book.prepare({ operationId: "invalid", baseRevision: 0, commands: [{ name: "fillCells", target: range("A2:A6"),
        params: { direction: "down", sourceLength: 1, mode: "copy", visibleOnly: true, overwrite: true, ...extra } }] })).toThrow();
    }
    expect(book.revision).toBe(0);
  } finally { await book.close(); }
});

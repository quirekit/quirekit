import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookRange, type WorkbookSnapshot } from "../index";

const sheetId = "orders";
const seed: WorkbookSnapshot = { id: "books", name: "Orders", revision: 0, version: 1, sheets: [{ id: sheetId, name: "Orders",
  cells: [1, 2, 3].map(row => ({ row, column: 3, input: { kind: "value", value: row } })) }] };

it("authorizes exact noncontiguous writes, keeps untargeted cells, and undoes the whole paste", async () => {
  let writable = true;
  const authorizeWrite = vi.fn((ranges: readonly WorkbookRange[]) => writable && ranges.every(item => item.startRow === item.endRow
    && item.startRow !== 2 && item.startColumn === 3 && item.endColumn === 3));
  const translate = vi.fn((_formula: string, rows: number, columns: number) => `=${rows}+${columns}`);
  const workbook = await openWorkbook(seed, { authorizeWrite, calculation: async () => ({
    async apply() {}, read: () => ({ status: "unavailable" }), translate, close() {}
  }) });
  const target = parseWorkbookRange(sheetId, "D2:E4");
  try {
    const command = { name: "pasteCells", target, params: {
      cells: [[{ kind: "formula", formula: "=A1" }, { kind: "value", value: 19 }], [{ kind: "formula", formula: "=A2" }, null]],
      rowOffsets: [0, 2], onlyFormulas: true, source: { rows: [0, 1], startColumn: 1 },
      formats: { styles: [{ bold: true }], indexes: [[0, null], [0, null]] }
    } };
    const accepted = workbook.prepare({ operationId: "clipboard", baseRevision: 0, commands: [command] });
    expect(accepted.changedCells).toBe(2);
    const exact = [parseWorkbookRange(sheetId, "D2"), parseWorkbookRange(sheetId, "D4")];
    expect(authorizeWrite).toHaveBeenLastCalledWith(exact);
    expect(translate.mock.calls).toEqual([["=A1", 1, 2], ["=A2", 2, 2]]);
    writable = false;
    await expect(workbook.commit(accepted.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
    writable = true;
    const retry = workbook.prepare({ operationId: "clipboard-retry", baseRevision: 0, commands: [command] });
    await workbook.commit(retry.id);
    expect(workbook.readRange(target, { includeFormat: true }).cells).toMatchObject([
      { input: { formula: "=1+2" }, format: { bold: true } }, { input: null },
      { input: { value: 2 } }, { input: null }, { input: { formula: "=2+2" }, format: { bold: true } }, { input: null }
    ]);
    await workbook.undo("undo-clipboard");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
  } finally { await workbook.close(); }
});

it("rejects malformed or unsorted matrices before writing", async () => {
  const workbook = await openWorkbook(seed);
  const target = parseWorkbookRange(sheetId, "D2:D4");
  try {
    expect(() => workbook.prepare({ operationId: "bad-rows", baseRevision: 0, commands: [{ name: "pasteCells", target, params: {
      cells: [[null], [null]], rowOffsets: [2, 0]
    } }] })).toThrow(/increasing paste rows/);
    expect(() => workbook.prepare({ operationId: "bad-styles", baseRevision: 0, commands: [{ name: "pasteCells", target, params: {
      formats: { styles: [{ bold: true }], indexes: [[0], [1], [0]] }
    } }] })).toThrow(/valid style indexes/);
    expect(workbook.snapshot()).toEqual(seed);
  } finally { await workbook.close(); }
});

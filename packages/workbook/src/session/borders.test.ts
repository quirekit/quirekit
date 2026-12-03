import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookRangesOverlap, type WorkbookSession, type WorkbookSnapshot } from "../index";

/** @param address - A1 coordinates on the test worksheet. @returns The native rectangle. */
const range = (address: string) => parseWorkbookRange("sheet", address);
const thin = { stroke: "thin", color: "#2B3E56" } as const;
const dashed = { stroke: "dashed", color: "#2BA395" } as const;
const seed: WorkbookSnapshot = {
  version: 1, id: "range-borders", name: "Range borders", revision: 0,
  sheets: [{ id: "sheet", name: "订单", cells: [{ row: 2, column: 2, input: { kind: "formula", formula: "=1+2" } }],
    formats: [{ row: 2, column: 0, format: { borders: { right: thin } } }, { row: 2, column: 2, format: { bold: true } }] }]
};

/** @param workbook - Open workbook. @param address - A1 coordinate. @returns Effective style after the transaction. */
function format(workbook: WorkbookSession, address: string) {
  const { sheetId, startRow: row, startColumn: column } = range(address);
  return workbook.readFormat({ sheetId, row, column });
}

/** @param workbook - Editable workbook. @param address - Destination. @param params - Described border operation options.
 * @returns A reversible edit candidate. */
function prepare(workbook: WorkbookSession, address: string, params: unknown) {
  return workbook.prepare({ operationId: "borders-" + workbook.revision, baseRevision: workbook.revision,
    commands: [{ name: "setRangeBorders", target: range(address), params }] });
}

it("writes only the selected perimeter and authorizes its actual positions", async () => {
  const workbook = await openWorkbook(seed, { authorizeWrite: writes => writes.every(write =>
    !workbookRangesOverlap(write, range("C3")) && !workbookRangesOverlap(write, range("A3"))) });
  try {
    const result = await workbook.commit(prepare(workbook, "B2:D4", { placement: "outside", border: dashed }).id);
    expect(result.changedCells).toBe(8);
    expect(format(workbook, "B2").borders).toEqual({ top: dashed, left: dashed });
    expect(format(workbook, "D3").borders).toEqual({ right: dashed });
    expect(format(workbook, "C4").borders).toEqual({ bottom: dashed });
    expect(format(workbook, "C3")).toEqual({ bold: true });
    expect(format(workbook, "A3").borders).toEqual({ right: thin });
    expect(format(workbook, "E3").borders).toBeUndefined();
    await workbook.undo("undo outline");
    expect(format(workbook, "B2").borders).toBeUndefined();
    expect(format(workbook, "A3").borders).toEqual({ right: thin });
  } finally { await workbook.close(); }
});

it("edits both sides of shared interior boundaries and clears one outside side independently", async () => {
  const workbook = await openWorkbook(seed);
  try {
    await workbook.commit(prepare(workbook, "B2:D4", { placement: "outside", border: thin }).id);
    await workbook.commit(prepare(workbook, "B2:D4", { placement: "inside", border: dashed }).id);
    expect(format(workbook, "C2").borders).toEqual({ top: thin, left: dashed, right: dashed, bottom: dashed });
    expect(format(workbook, "C3").borders).toEqual({ top: dashed, right: dashed, bottom: dashed, left: dashed });
    await workbook.commit(prepare(workbook, "B2:D4", { placement: "top", border: null }).id);
    expect(format(workbook, "C2").borders).toEqual({ left: dashed, right: dashed, bottom: dashed });
    expect(format(workbook, "C3").borders?.top).toEqual(dashed);
    await workbook.undo("restore top");
    expect(format(workbook, "C2").borders?.top).toEqual(thin);
  } finally { await workbook.close(); }
});

it("skips seams inside a merge and rejects a partial merged range", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ ...seed.sheets[0]!, merges: [range("C5:D6")] }] });
  try {
    expect(() => prepare(workbook, "C5:C6", { placement: "top", border: thin })).toThrow("完整");
    await workbook.commit(prepare(workbook, "B5:D6", { placement: "all", border: dashed }).id);
    expect(format(workbook, "C5").borders).toEqual({ top: dashed, left: dashed });
    expect(format(workbook, "D6").borders).toEqual({ bottom: dashed, right: dashed });
    expect(format(workbook, "B5").borders).toEqual({ top: dashed, right: dashed, bottom: dashed, left: dashed });
    await workbook.commit(prepare(workbook, "C5:D6", { placement: "all", border: null }).id);
    expect(format(workbook, "D6").borders).toBeUndefined();
    expect(format(workbook, "B5").borders?.right).toEqual(dashed);
  } finally { await workbook.close(); }
});

it("rejects the whole border operation when one affected cell is protected", async () => {
  const workbook = await openWorkbook(seed, { authorizeWrite: writes => writes.every(write => !workbookRangesOverlap(write, range("D3"))) });
  try {
    expect(() => prepare(workbook, "B2:D4", { placement: "outside", border: dashed })).toThrow("write permission");
    expect(format(workbook, "B2").borders).toBeUndefined();
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

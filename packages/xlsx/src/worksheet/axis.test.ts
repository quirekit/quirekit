import { expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../index";

const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "stock", name: "库存", sheets: [
    { id: "stock", name: "库存", cells: [{ row: 1, column: 1, input: { kind: "value", value: "0007" } }],
      formats: [{ row: 1, column: 2, format: { background: "#DBEFAB" } }] },
    { id: "unrelated", name: "说明", cells: [{ row: 0, column: 0, input: { kind: "value", value: "保留" } }] }
  ]
};
const path = "xl/worksheets/sheet1.xml";

/** @param pane - Whether to include a source view that requires its own mapping. @returns SpreadsheetML archive. */
function sourceWorkbook(pane = false): Uint8Array {
  const parts = unzipSync(createXlsx(seed));
  parts[path] = strToU8(strFromU8(parts[path]!)
    .replace("<sheetData>", '<dimension ref="B2:C2"/><sheetViews><sheetView workbookViewId="0" topLeftCell="B2">'
      + (pane ? '<pane ySplit="1" topLeftCell="A2" state="frozen"/>' : "")
      + '<selection activeCell="B2" sqref="B2:C2"/></sheetView></sheetViews>'
      + '<cols><col min="2" max="3" width="22" customWidth="1"/></cols><sheetData>')
    .replace('<row r="2">', '<row r="2" ht="31" customHeight="1" spans="2:3">'));
  return zipSync(parts);
}

it("relocates native rows, widths, styled blanks and view state before applying authored changes", async () => {
  const original = sourceWorkbook();
  const file = openXlsx("库存", original);
  const id = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions });
  try {
    const prepared = workbook.prepare({ operationId: "grow", baseRevision: 0, commands: [
      { name: "insertRows", target: parseWorkbookRange(id, "A2"), params: {} },
      { name: "insertColumns", target: parseWorkbookRange(id, "B1"), params: { position: "after" } },
      { name: "setCellFormat", target: parseWorkbookRange(id, "D3"), params: { bold: true } }
    ] });
    await workbook.commit(prepared.id);
    const bytes = file.write(workbook.snapshot());
    const result = unzipSync(bytes);
    const sheet = strFromU8(result[path]!);
    expect(sheet).toContain('<row r="3" ht="31" customHeight="1">');
    expect(sheet).toContain('<col min="2" max="2" width="22" customWidth="1"/>');
    expect(sheet).toContain('<col min="4" max="4" width="22" customWidth="1"/>');
    expect(sheet).toContain('topLeftCell="B3"');
    expect(sheet).toContain('activeCell="B3" sqref="B3:D3"');
    expect(result["xl/worksheets/sheet2.xml"]).toEqual(unzipSync(original)["xl/worksheets/sheet2.xml"]);
    const reopened = openXlsx("库存", bytes);
    const appearance = reopened.appearance.sheets.get(id)!;
    expect(reopened.snapshot.sheets[0]?.cells).toMatchObject([{ row: 2, column: 1, input: { value: "0007" } }]);
    expect(reopened.appearance.styles[appearance.cellStyles[2]![3]!]).toMatchObject({ background: "#DBEFAB", bold: true });
    await workbook.undo("restore-layout");
    expect(file.write(workbook.snapshot())).toEqual(original);
  } finally { await workbook.close(); }
});

it("reports positional source restrictions by sheet and preserves an unrelated frozen view", async () => {
  const original = sourceWorkbook(true);
  const file = openXlsx("库存", original);
  const [frozen, editable] = file.snapshot.sheets;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions });
  try {
    expect(file.restrictions).toEqual([]);
    expect(file.axisRestrictions.get(frozen!.id)).toMatch(/冻结/u);
    expect(() => workbook.prepare({ operationId: "blocked", baseRevision: 0, commands: [
      { name: "insertRows", target: parseWorkbookRange(frozen!.id, "A2"), params: {} }
    ] })).toThrow(/冻结/u);
    const prepared = workbook.prepare({ operationId: "other", baseRevision: 0, commands: [
      { name: "deleteRows", target: parseWorkbookRange(editable!.id, "A1"), params: {} }
    ] });
    await workbook.commit(prepared.id);
    expect(unzipSync(file.write(workbook.snapshot()))[path]).toEqual(unzipSync(original)[path]);
  } finally { await workbook.close(); }
});

it("moves native cells and styled blanks within lanes while retaining row, column and view records", async () => {
  const original = sourceWorkbook(true);
  const file = openXlsx("库存", original);
  const id = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions,
    cellShiftRestrictions: file.cellShiftRestrictions });
  try {
    expect(workbook.axisRestriction(id)).toMatch(/冻结/u);
    expect(workbook.cellShiftRestriction(id)).toBeUndefined();
    const prepared = workbook.prepare({ operationId: "move-cells", baseRevision: 0, commands: [
      { name: "insertCells", target: parseWorkbookRange(id, "B2"), params: { direction: "right" } },
      { name: "insertCells", target: parseWorkbookRange(id, "C2:D2"), params: { direction: "down" } }
    ] });
    expect(prepared.cellShifts).toMatchObject([{ direction: "right" }, { direction: "down" }]);
    const added = await workbook.commit(prepared.id);
    expect(added.axisSplices).toBeUndefined();
    const bytes = file.write(workbook.snapshot());
    const result = unzipSync(bytes);
    const sheet = strFromU8(result[path]!);
    expect(sheet).toContain('<row r="2" ht="31" customHeight="1"');
    expect(sheet).toContain('<col min="2" max="3" width="22" customWidth="1"/>');
    expect(sheet).toContain('activeCell="B2" sqref="B2:C2"');
    expect(sheet).toContain('<pane ySplit="1" topLeftCell="A2" state="frozen"/>');
    expect(result["xl/worksheets/sheet2.xml"]).toEqual(unzipSync(original)["xl/worksheets/sheet2.xml"]);
    const reopened = openXlsx("库存", bytes);
    const appearance = reopened.appearance.sheets.get(id)!;
    expect(reopened.snapshot.sheets[0]?.cells).toMatchObject([{ row: 2, column: 2, input: { value: "0007" } }]);
    expect(reopened.appearance.styles[appearance.cellStyles[2]![3]!]).toMatchObject({ background: "#DBEFAB" });
    expect((await workbook.undo("restore-cells"))?.cellShifts?.map(shift => shift.direction)).toEqual(["up", "left"]);
    expect(file.write(workbook.snapshot())).toEqual(original);
    await workbook.redo("repeat-cell-shift");
    expect(file.write(workbook.snapshot())).toEqual(bytes);
  } finally { await workbook.close(); }
});

it("moves entire native row and column records and preserves unrelated worksheets and frozen panes", async () => {
  const original = sourceWorkbook(true);
  const file = openXlsx("库存", original);
  const id = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions,
    cellShiftRestrictions: file.cellShiftRestrictions });
  try {
    const candidate = workbook.prepare({ operationId: "move-axes", baseRevision: 0, commands: [
      { name: "moveRows", target: parseWorkbookRange(id, "B2"), params: { destination: 5 } },
      { name: "moveColumns", target: parseWorkbookRange(id, "B1:C1"), params: { destination: 5 } }
    ] });
    expect(candidate.axisMoves).toMatchObject([{ axis: "row", index: 1, destination: 4, count: 1 },
      { axis: "column", index: 1, destination: 4, count: 2 }]);
    await workbook.commit(candidate.id);
    const bytes = file.write(workbook.snapshot());
    const parts = unzipSync(bytes);
    const sheet = strFromU8(parts[path]!);
    expect(sheet).toContain('<row r="5" ht="31" customHeight="1"');
    expect(sheet).toContain('<col min="5" max="6" width="22" customWidth="1"/>');
    expect(sheet).toContain('<pane ySplit="1" topLeftCell="A2" state="frozen"/>');
    expect(parts["xl/worksheets/sheet2.xml"]).toEqual(unzipSync(original)["xl/worksheets/sheet2.xml"]);
    const reopened = openXlsx("库存", bytes);
    expect(reopened.snapshot.sheets[0]?.cells).toMatchObject([{ row: 4, column: 4, input: { value: "0007" } }]);
    const style = reopened.appearance.sheets.get(id)!.cellStyles[4]![5]!;
    expect(reopened.appearance.styles[style]).toMatchObject({ background: "#DBEFAB" });
    expect((await workbook.undo("undo-axis-move"))?.axisMoves).toMatchObject([{ axis: "column", index: 4, destination: 1 },
      { axis: "row", index: 4, destination: 1 }]);
    expect(file.write(workbook.snapshot())).toEqual(original);
    await workbook.redo("redo-axis-move");
    expect(file.write(workbook.snapshot())).toEqual(bytes);
  } finally { await workbook.close(); }
});

it("saves cross-sheet axis copies with native dimensions and a styled blank", async () => {
  const original = sourceWorkbook(true);
  const file = openXlsx("库存", original);
  const [from, to] = file.snapshot.sheets;
  const source = from!.id;
  const target = to!.id;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions });
  try {
    const candidate = workbook.prepare({ operationId: "copy-native-axes", baseRevision: 0, commands: [
      { name: "insertCopiedColumns", target: parseWorkbookRange(target, "A1"), params: { source: { sheetId: source, range: "B:C" } } },
      { name: "insertCopiedRows", target: parseWorkbookRange(target, "A4"), params: { source: { sheetId: source, range: "2:2" } } }
    ] });
    await workbook.commit(candidate.id);
    const bytes = file.write(workbook.snapshot());
    const parts = unzipSync(bytes);
    expect(parts[path]).toEqual(unzipSync(original)[path]);
    expect(strFromU8(parts["xl/worksheets/sheet2.xml"]!)).toMatch(/<col min="1" max="2" width="22"/u);
    expect(strFromU8(parts["xl/worksheets/sheet2.xml"]!)).toContain('<row r="4" ht="31" customHeight="1"');
    const reopened = openXlsx("库存", bytes);
    expect(reopened.snapshot.sheets[1]?.cells).toMatchObject([
      { row: 0, column: 2, input: { value: "保留" } },
      { row: 1, column: 0, input: { value: "0007" } },
      { row: 3, column: 1, input: { value: "0007" } }
    ]);
    const { styles, sheets } = reopened.appearance;
    const cellStyles = sheets.get(target)!.cellStyles;
    expect(styles[cellStyles[1]![1]!]).toMatchObject({ background: "#DBEFAB" });
    expect(styles[cellStyles[3]![2]!]).toMatchObject({ background: "#DBEFAB" });
    await workbook.undo("undo-axis-copy");
    expect(file.write(workbook.snapshot())).toEqual(original);
    await workbook.redo("redo-axis-copy");
    expect(file.write(workbook.snapshot())).toEqual(bytes);
    const remove = workbook.prepare({ operationId: "remove-copy-source", baseRevision: workbook.revision,
      commands: [{ name: "deleteWorksheet", target: parseWorkbookRange(source, "A1"), params: {} }] });
    await workbook.commit(remove.id);
    const independent = openXlsx("说明", file.write(workbook.snapshot()));
    expect(independent.snapshot.sheets).toHaveLength(1);
    const remaining = independent.appearance.sheets.get(independent.snapshot.sheets[0]!.id)!;
    expect(independent.appearance.styles[remaining.cellStyles[3]![2]!]).toMatchObject({ background: "#DBEFAB" });
    expect(remaining.rows.get(3)?.size).toBeCloseTo(31 * 4 / 3);
  } finally { await workbook.close(); }
});

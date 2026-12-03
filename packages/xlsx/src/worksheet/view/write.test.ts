import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const path = "xl/worksheets/sheet1.xml";
const initial: WorkbookSnapshot = {
  version: 1, id: "list", name: "Inventory", revision: 0,
  sheets: [
    { id: "stock", name: "Stock", cells: [{ row: 2, column: 1, input: { kind: "formula", formula: "=6+6" } }] },
    { id: "notes", name: "Notes", cells: [] }
  ]
};

/** @param view - Native view children. @returns Source parts with a cached formula and untouched view settings. */
function source(view: string): Uint8Array {
  const parts = unzipSync(createXlsx(initial, { result: () => ({ status: "value", value: 12 }) }));
  parts[path] = strToU8(strFromU8(parts[path]!).replace("<sheetData>",
    '<sheetViews><sheetView workbookViewId="0" showZeros="0">' + view + '</sheetView></sheetViews><sheetData>'));
  return zipSync(parts);
}

/** @param workbook - Live workbook. @param id - Target sheet. @param name - Command.
 * @param range - A1 range for the operation. @param params - Valid command input. @returns Result of publishing the edit. */
function edit(workbook: WorkbookSession, id: string, name: string, range: string, params: unknown = {}) {
  const candidate = workbook.prepare({ baseRevision: workbook.revision, operationId: name + workbook.revision,
    commands: [{ name, target: parseWorkbookRange(id, range), params }] });
  return workbook.commit(candidate.id);
}

it("preserves formula caches, unrelated parts and window settings across view-only writes", async () => {
  const original = source('<selection activeCell="B3" sqref="B3:C3"/>');
  const file = openXlsx("Inventory", original);
  const id = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot);
  try {
    const settings = { freeze: { rows: 2, columns: 1 }, showGridlines: false, showHeadings: false, zoomPercent: 150 };
    await edit(workbook, id, "setWorksheetView", "B3", settings);
    const bytes = file.write(workbook.snapshot());
    const parts = unzipSync(bytes);
    const xml = strFromU8(parts[path]!);
    expect(xml).toContain('showZeros="0" showGridLines="0" showRowColHeaders="0" zoomScaleNormal="150" zoomScale="150"');
    expect(xml).toContain('<pane xSplit="1" ySplit="2" topLeftCell="B3" activePane="bottomRight" state="frozen"/>');
    expect(xml).toContain('<selection activeCell="B3" sqref="B3:C3" pane="bottomRight"/>');
    expect(xml).toContain("<f>6+6</f><v>12</v>");
    expect(strFromU8(parts["xl/workbook.xml"]!)).toContain("<bookViews><workbookView/></bookViews><sheets>");
    expect(parts["xl/worksheets/sheet2.xml"]).toEqual(unzipSync(original)["xl/worksheets/sheet2.xml"]);
    expect(openXlsx("Round trip", bytes).snapshot.sheets[0]?.view).toEqual(settings);
    await workbook.undo("undo-worksheet-view");
    expect(file.write(workbook.snapshot())).toEqual(original);
  } finally { await workbook.close(); }
});

it("relocates an imported normal frozen pane and clears its pane-specific selection on unfreeze", async () => {
  const file = openXlsx("Inventory", source('<pane xSplit="1" ySplit="2" topLeftCell="C7" activePane="bottomRight" state="frozen"/>'
    + '<selection pane="bottomRight" activeCell="B3" sqref="B3"/>'));
  const id = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot, { axisRestrictions: file.axisRestrictions, freezeRestrictions: file.freezeRestrictions });
  try {
    expect(file.axisRestrictions.has(id)).toBe(false);
    expect(workbook.worksheetView(id)).toMatchObject({ freeze: { rows: 2, columns: 1 }, scrollAnchor: { row: 6, column: 2 } });
    await edit(workbook, id, "clearCells", "B3");
    await edit(workbook, id, "insertRows", "A2");
    const moved = file.write(workbook.snapshot());
    expect(strFromU8(unzipSync(moved)[path]!)).toContain('ySplit="3" topLeftCell="C8"');
    expect(openXlsx("Moved", moved).snapshot.sheets[0]?.view).toMatchObject({ freeze: { rows: 3, columns: 1 }, scrollAnchor: { row: 7, column: 2 } });
    await edit(workbook, id, "setWorksheetView", "A1", { freeze: { rows: 0, columns: 0 } });
    const cleared = file.write(workbook.snapshot());
    const xml = strFromU8(unzipSync(cleared)[path]!);
    expect(xml).not.toContain("<pane");
    expect(xml).not.toContain('pane="bottomRight"');
    expect(xml).toContain('topLeftCell="C8"');
    expect(openXlsx("Unfrozen", cleared).snapshot.sheets[0]?.view).toMatchObject({ freeze: { rows: 0, columns: 0 } });
  } finally { await workbook.close(); }
});

it("changes ordinary view flags while preserving unhandled splits", async () => {
  const pane = '<pane xSplit="725" topLeftCell="D1" activePane="topRight" state="split"/>';
  const file = openXlsx("Inventory", source(pane));
  const id = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot, { freezeRestrictions: file.freezeRestrictions });
  try {
    expect(workbook.freezeRestriction(id)).toContain("拆分");
    expect(() => edit(workbook, id, "setWorksheetView", "B2", { freeze: { rows: 1, columns: 1 } })).toThrow(/拆分/u);
    await edit(workbook, id, "setWorksheetView", "B2", { showGridlines: false, zoomPercent: 85 });
    const xml = strFromU8(unzipSync(file.write(workbook.snapshot()))[path]!);
    expect(xml).toContain(pane);
    expect(xml).toContain('showGridLines="0"');
    expect(xml).toContain('zoomScale="85"');
  } finally { await workbook.close(); }
});

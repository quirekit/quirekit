import { expect, it, vi } from "vitest";
import { createWorkbookRowProjection, openWorkbook, parseWorkbookRange, workbookColumns, workbookRows, type WorkbookRasterAsset, type WorkbookSession, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "list", name: "Inventory",
  sheets: [{ id: "stock", name: "Stock", cells: [{ row: 1, column: 1, input: { kind: "value", value: 12 } }] }]
};
const target = parseWorkbookRange("stock", "B2");

/** @param workbook - Open session. @param name - Installed command. @param params - Command payload.
 * @returns Receipt after publishing the candidate in the current revision. */
function edit(workbook: WorkbookSession, name: string, params: unknown = {}) {
  const candidate = workbook.prepare({ operationId: name + workbook.revision, baseRevision: workbook.revision,
    commands: [{ name, target, params }] });
  return workbook.commit(candidate.id);
}

it("authorizes view settings across the worksheet and keeps their history independent of calculation", async () => {
  let wholeSheetAllowed = false;
  const apply = vi.fn(async () => {});
  const factory = vi.fn(async () => ({
    apply, close() {}, read: () => ({ status: "unavailable" as const }), translate: (formula: string) => formula
  }));
  const workbook = await openWorkbook(seed, {
    calculation: factory,
    authorizeWrite: ranges => wholeSheetAllowed || ranges.every(range => range.endRow < workbookRows - 1 && range.endColumn < workbookColumns - 1)
  });
  try {
    expect(workbook.worksheetView("stock")).toMatchObject({ showGridlines: true, zoomPercent: 100 });
    const update = { freeze: { rows: 2, columns: 2 }, showGridlines: false, showHeadings: false, zoomPercent: 125 };
    expect(() => edit(workbook, "setWorksheetView", update)).toThrow(/permission/u);
    wholeSheetAllowed = true;
    const receipt = await edit(workbook, "setWorksheetView", update);
    expect(receipt).toMatchObject({ changedCells: 0, revision: 1, viewChanges: [{ sheetId: "stock", after: update }] });
    expect(workbook.worksheetView("stock")).toEqual(update);
    expect(workbook.snapshot().sheets[0]?.view).toEqual(update);
    expect((await edit(workbook, "setWorksheetView", update)).revision).toBe(1);
    await workbook.undo("undo-view");
    expect(workbook.worksheetView("stock")).toMatchObject({ freeze: { rows: 0, columns: 0 }, zoomPercent: 100 });
    await workbook.redo("redo-view");
    expect(workbook.worksheetView("stock")).toEqual(update);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
  } finally { await workbook.close(); }
});

it("keeps the frozen prefix attached to surviving rows and copies it independently", async () => {
  const workbook = await openWorkbook(seed);
  try {
    await edit(workbook, "setWorksheetView", { freeze: { rows: 2, columns: 1 } });
    await edit(workbook, "insertRows");
    expect(workbook.worksheetView("stock").freeze).toEqual({ rows: 3, columns: 1 });
    await edit(workbook, "deleteRows");
    expect(workbook.worksheetView("stock").freeze).toEqual({ rows: 2, columns: 1 });
    const copyId = "00000000-0000-4000-8000-000000000001";
    await edit(workbook, "duplicateWorksheet", { newSheetId: copyId, name: "Stock Copy" });
    expect(workbook.worksheetView(copyId).freeze).toEqual({ rows: 2, columns: 1 });
    await edit(workbook, "setWorksheetView", { freeze: { rows: 0, columns: 0 } });
    expect(workbook.worksheetView(copyId).freeze).toEqual({ rows: 2, columns: 1 });
    await workbook.undo("restore-source-pane");
    expect(workbook.worksheetView("stock").freeze).toEqual({ rows: 2, columns: 1 });
  } finally { await workbook.close(); }
});

it("saves print layout with whole-sheet permission and relocates print areas and titles on insert", async () => {
  let allowed = false;
  const workbook = await openWorkbook(seed, {
    authorizeWrite: ranges => ranges.every(range => allowed || range.endRow < workbookRows - 1)
  });
  const layout = { areas: ["B2:D8", "B12:D20"], titleRows: "1:2", titleColumns: "A:A", landscape: true,
    horizontalCentered: true,
    scaling: { kind: "fit", width: 1, height: 0 } };
  try {
    expect(() => edit(workbook, "setWorksheetPrintLayout", { layout })).toThrow(/permission/u);
    allowed = true;
    const receipt = await edit(workbook, "setWorksheetPrintLayout", { layout });
    expect(receipt).toMatchObject({ changedCells: 0, viewChanges: [{ after: { printLayout: { landscape: true } } }] });
    const print = workbook.worksheetView("stock").printLayout!;
    expect(print).toMatchObject({ areas: [{ startRow: 1, endRow: 7 }, { startRow: 11, endRow: 19 }],
      titleRows: { first: 0, last: 1 }, titleColumns: { first: 0, last: 0 }, horizontalCentered: true });
    await edit(workbook, "insertRows");
    expect(workbook.worksheetView("stock").printLayout).toMatchObject({ areas: [{ startRow: 2, endRow: 8 }, { startRow: 12, endRow: 20 }],
      titleRows: { first: 0, last: 2 } });
    await workbook.undo("restore-print-positions");
    expect(workbook.worksheetView("stock").printLayout).toEqual(print);
    await edit(workbook, "setWorksheetPrintLayout", { layout: { landscape: false } });
    expect(workbook.worksheetView("stock").printLayout).toEqual({ ...print, landscape: false });
    await edit(workbook, "setWorksheetPrintLayout", { layout: { horizontalCentered: false, verticalCentered: true } });
    expect(workbook.worksheetView("stock").printLayout?.horizontalCentered).toBeUndefined();
    expect(workbook.worksheetView("stock").printLayout?.verticalCentered).toBe(true);
    await edit(workbook, "setWorksheetPrintLayout", { layout: null });
    expect(workbook.worksheetView("stock").printLayout).toBeUndefined();
  } finally { await workbook.close(); }
});

it("installs one background resource through history and rejects a partly authorized batch", async () => {
  const tile: WorkbookRasterAsset = { id: "watermark", mimeType: "image/png",
    data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII=" };
  let allowOther = false;
  const workbook = await openWorkbook({ ...seed, sheets: [...seed.sheets, { id: "other", name: "Other", cells: [] }] }, {
    authorizeWrite: ranges => allowOther || ranges.every(range => range.sheetId !== "other")
  });
  try {
    const commands = [{ name: "setWorkbookBackground", target: "workbook" as const, params: { assetId: tile.id, imageAssets: [tile] } }];
    expect(() => workbook.prepare({ operationId: "blocked", baseRevision: 0, commands })).toThrow(/permission/u);
    expect(workbook.snapshot().imageAssets).toBeUndefined();
    allowOther = true;
    expect(() => edit(workbook, "setWorksheetBackground", { assetId: "missing" })).toThrow(/missing/u);
    const draft = workbook.prepare({ operationId: "apply-background", baseRevision: 0, commands });
    expect(workbook.worksheetView("stock").backgroundAssetId).toBeUndefined();
    const applied = await workbook.commit(draft.id);
    expect(applied.viewChanges).toHaveLength(2);
    expect(workbook.snapshot().imageAssets).toEqual([tile]);
    await workbook.undo("undo-background");
    expect(workbook.snapshot().imageAssets).toBeUndefined();
    await workbook.redo("redo-background");
    expect(workbook.worksheetView("other").backgroundAssetId).toBe(tile.id);
    await edit(workbook, "setWorksheetBackground", { assetId: null });
    expect(workbook.worksheetView("stock").backgroundAssetId).toBeUndefined();
    expect(workbook.snapshot().imageAssets).toEqual([tile]);
  } finally { await workbook.close(); }
});

it("keeps named filters and sort keys with their columns through insert, delete and undo", async () => {
  const workbook = await openWorkbook(seed);
  try {
    const filterRange = parseWorkbookRange("stock", "B1:C5");
    const filter = async () => {
      const candidate = workbook.prepare({ operationId: "filter", baseRevision: workbook.revision,
        commands: [{ name: "setWorksheetFilter", target: filterRange, params: { columns: [] } }] });
      await workbook.commit(candidate.id);
    };
    await filter();
    const rule = { kind: "values", values: ["12"], blanks: false };
    const sort = { keys: [{ column: "B", direction: "desc" }, { column: "C", direction: "asc" }] };
    const save = { action: "save", name: "In stock", filters: [{ range: "B1:C5", columns: [{ column: "B", rule }], sort }] };
    expect(() => edit(workbook, "setWorksheetNamedView", { ...save, filters: [{ ...save.filters[0], range: "A1:C5" }] })).toThrow();
    expect(() => edit(workbook, "setWorksheetNamedView", { ...save, filters: [{ ...save.filters[0], sort: { keys: [
      { column: "A", direction: "asc" }
    ] } }] })).toThrow();
    const saved = await edit(workbook, "setWorksheetNamedView", save);
    const views = workbook.worksheetView("stock").namedViews!;
    expect(views[0]).toMatchObject({ name: "In stock", filters: [{ columns: [{ column: 1, rule }], sort }] });
    expect(saved.changedCells).toBe(0);
    expect(workbook.filteredRows("stock")).toEqual([]);
    expect(() => edit(workbook, "setWorksheetNamedView", { ...save, name: "IN STOCK" })).toThrow();
    const id = views[0]!.id;
    await edit(workbook, "setWorksheetNamedView", { action: "rename", id, name: "Warehouse" });
    await workbook.undo("undo-rename");
    expect(workbook.worksheetView("stock").namedViews).toEqual(views);
    await edit(workbook, "insertColumns");
    expect(workbook.worksheetView("stock").namedViews?.[0]?.filters[0]).toMatchObject({
      columns: [{ column: 2, rule }], sort: { keys: [{ column: "C", direction: "desc" }, { column: "D", direction: "asc" }] }
    });
    const removeSortColumn = workbook.prepare({ baseRevision: workbook.revision, operationId: "delete-sort-column",
      commands: [{ name: "deleteColumns", target: parseWorkbookRange("stock", "D1"), params: {} }] });
    await workbook.commit(removeSortColumn.id);
    expect(workbook.worksheetView("stock").namedViews?.[0]?.filters[0]?.sort?.keys).toEqual([{ column: "C", direction: "desc" }]);
    await workbook.undo("undo-deleting-sort-column");
    expect(workbook.worksheetView("stock").namedViews?.[0]?.filters[0]?.sort?.keys).toHaveLength(2);
    await edit(workbook, "removeWorksheetFilter");
    expect(workbook.worksheetView("stock").namedViews?.[0]?.filters).toEqual([]);
    await workbook.undo("restore-filter-owner");
    expect(workbook.worksheetView("stock").namedViews?.[0]?.filters).toHaveLength(1);
    await edit(workbook, "setWorksheetNamedView", { action: "delete", id });
    expect(workbook.worksheetView("stock").namedViews).toBeUndefined();
  } finally { await workbook.close(); }
});

it("previews a personal row order from current data and visibility without a workbook edit", async () => {
  const sheetId = "stock";
  const range = parseWorkbookRange(sheetId, "A1:B5");
  const values = [["Product", "Stock"], ["Blue", 30], ["Red", 12], ["Yellow", 4], ["Black", 18]];
  const snapshot: WorkbookSnapshot = { ...seed, sheets: [{
    ...seed.sheets[0]!, cells: values.flatMap((items, row) => items.map((value, column) => ({ row, column, input: { kind: "value", value } })))
  }] };
  const workbook = await openWorkbook(snapshot, { isEditable: () => false });
  try {
    const before = workbook.snapshot();
    const options = { header: true, keys: [{ column: "B", direction: "asc" as const }] };
    expect(workbook.previewRowSort(range, options, [2])).toEqual({
      ...range, startRow: 1, destinations: [4, 2, 1, 3]
    });
    expect(workbook.previewRowSort(range, options, [1, 2, 3])).toBeUndefined();
    expect(workbook.snapshot()).toEqual(before);
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

it("keeps whole selections intact and maps independently sorted column bands", () => {
  const sheetId = "stock";
  const rows = createWorkbookRowProjection(sheetId, [
    { ...parseWorkbookRange(sheetId, "A2:B4"), destinations: [3, 2, 1] },
    { ...parseWorkbookRange(sheetId, "D2:E4"), destinations: [2, 1, 3] }
  ]);
  const all = parseWorkbookRange(sheetId, "A1:E5");
  expect(rows.sourceAreas(all)).toEqual([all]);
  expect(rows.displayAreas(all)).toEqual([all]);
  expect(rows.sourceAreas(parseWorkbookRange(sheetId, "A2:E2"))).toEqual([
    parseWorkbookRange(sheetId, "C2"), parseWorkbookRange(sheetId, "A4:B4"), parseWorkbookRange(sheetId, "D3:E3")
  ]);
  expect(rows.sourceRow(parseWorkbookRange(sheetId, "A2:B2"))).toBe(3);
  expect(rows.sourceRow(parseWorkbookRange(sheetId, "A2:E2"))).toBeUndefined();
});

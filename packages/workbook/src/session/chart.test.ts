import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "../index";

const inventory: WorkbookSnapshot = {
  version: 1, id: "inventory", revision: 0, name: "Inventory",
  sheets: [{ id: "orders", name: "Orders", cells: [] }, { id: "report", name: "Report", cells: [] }]
};
const id = "00000000-0000-4000-8000-000000000002";
const target = parseWorkbookRange("report", "A1");
const binding = {
  categories: { sheetId: "orders", range: "A2:A4" },
  series: [
    { nameCell: { sheetId: "orders", range: "B1" }, values: { sheetId: "orders", range: "B2:B4" } },
    { name: "Received", values: { sheetId: "orders", range: "C2:C4" } }
  ]
};

/** @param workbook - Live session. @param name - Installed command. @param params - Chart or sheet options.
 * @param range - Target for the operation. @returns Reversible chart or worksheet change. */
function edit(workbook: WorkbookSession, name: string, params: unknown, range = target) {
  const preview = workbook.prepare({
    operationId: name + workbook.revision, baseRevision: workbook.revision, commands: [{ name, target: range, params }]
  });
  return workbook.commit(preview.id);
}

it("authorizes chart data and anchor scopes, and publishes object changes without changing cells", async () => {
  let access = false;
  const workbook = await openWorkbook(inventory, { authorizeWrite: ranges => access || ranges.every(range => range.sheetId !== "orders") });
  try {
    const create = { id, type: "column", title: "Orders by district", binding };
    expect(() => edit(workbook, "createChart", create)).toThrow(/permission/u);
    access = true;
    const receipt = await edit(workbook, "createChart", create);
    expect(receipt).toMatchObject({ revision: 1, changedCells: 0, chartChanges: [{ id, before: null, after: { id } }] });
    const original = workbook.charts()[0]!;
    expect(original.binding.series[0]?.values).toEqual(parseWorkbookRange("orders", "B2:B4"));
    expect(workbook.snapshot().charts).toEqual([original]);
    await edit(workbook, "updateChart", { id, type: "area", title: "Receipts",
      position: { from: { cell: "E5", x: 8 }, to: { cell: "L20" } } });
    expect(workbook.charts()[0]).toMatchObject({ type: "area", title: "Receipts", anchor: { from: { row: 4, column: 4, x: 8 } } });
    await edit(workbook, "deleteChart", { id });
    expect(workbook.charts()).toEqual([]);
    await workbook.undo("restore");
    expect(workbook.charts()[0]?.title).toBe("Receipts");
    await workbook.undo("revert");
    expect(workbook.charts()).toEqual([original]);
  } finally { await workbook.close(); }
});

it("remaps data and drawing anchors through worksheet changes without detaching the chart", async () => {
  const workbook = await openWorkbook(inventory);
  try {
    await edit(workbook, "createChart", { id, type: "line", binding });
    await edit(workbook, "insertRows", {}, parseWorkbookRange("orders", "A3"));
    expect(workbook.charts()[0]?.binding.categories).toEqual(parseWorkbookRange("orders", "A2:A5"));
    await workbook.undo("restore-data");
    expect(workbook.charts()[0]?.binding.categories).toEqual(parseWorkbookRange("orders", "A2:A4"));
    expect(() => edit(workbook, "deleteWorksheet", {}, parseWorkbookRange("orders", "A1"))).toThrow(/chart/u);
    const copyId = "00000000-0000-4000-8000-000000000003";
    await edit(workbook, "duplicateWorksheet", { newSheetId: copyId, name: "Report Copy" });
    expect(workbook.charts()).toHaveLength(2);
    const copy = workbook.charts().find(chart => chart.anchor.sheetId === copyId);
    expect(copy?.id).not.toBe(id);
    expect(copy?.binding).toEqual(workbook.charts()[0]?.binding);
    await edit(workbook, "deleteWorksheet", {});
    expect(workbook.charts().map(chart => chart.anchor.sheetId)).toEqual([copyId]);
    await workbook.undo("restore-report");
    expect(workbook.charts().map(chart => chart.id)).toContain(id);
  } finally { await workbook.close(); }
});

it("edits combination plots and axis scales atomically without losing them during range changes", async () => {
  let allowed = false;
  const workbook = await openWorkbook(inventory, { authorizeWrite: ranges => allowed || ranges.every(range => range.sheetId !== "orders") });
  try {
    const create = { id, type: "combination", binding, valueAxes: { secondary: { min: 0, max: 1, format: "0.0%" } } };
    expect(() => edit(workbook, "createChart", create)).toThrow(/permission/u);
    expect(workbook.revision).toBe(0);
    allowed = true;
    await edit(workbook, "createChart", create);
    const initial = workbook.charts()[0]!;
    expect(initial).toMatchObject({ type: "combination", valueAxes: create.valueAxes, binding: { series: [
      { plot: { type: "column", axis: "primary" } }, { plot: { type: "line", axis: "secondary" } }
    ] } });
    expect(() => edit(workbook, "updateChart", { id, valueAxes: { secondary: { min: 5, max: 1 } } })).toThrow(/minimum/u);
    expect(workbook.charts()[0]).toBe(initial);

    await edit(workbook, "insertRows", {}, parseWorkbookRange("orders", "A3"));
    expect(workbook.charts()[0]).toMatchObject({ valueAxes: create.valueAxes, binding: { series: [
      { plot: { type: "column", axis: "primary" }, values: parseWorkbookRange("orders", "B2:B5") },
      { plot: { type: "line", axis: "secondary" }, values: parseWorkbookRange("orders", "C2:C5") }
    ] } });
    await workbook.undo("undo-insert");
    const revised = { categories: binding.categories, series: binding.series.map((series, index) => ({
      ...series, plot: { type: index === 0 ? "column" : "area", axis: "primary" }
    })) };
    await edit(workbook, "updateChart", { id, binding: revised });
    expect(workbook.charts()[0]?.binding.series[1]?.plot).toEqual({ type: "area", axis: "primary" });
    expect(workbook.charts()[0]?.valueAxes).toBeUndefined();
    await workbook.undo("undo-combination-update");
    expect(workbook.charts()).toEqual([initial]);
    await edit(workbook, "updateChart", { id, type: "line" });
    expect(workbook.charts()[0]?.binding.series.every(series => series.plot === undefined)).toBe(true);
    expect(workbook.charts()[0]?.valueAxes).toBeUndefined();
    await workbook.undo("undo-family");
    expect(workbook.charts()).toEqual([initial]);
  } finally { await workbook.close(); }
});

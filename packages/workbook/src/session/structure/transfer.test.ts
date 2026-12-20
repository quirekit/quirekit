import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookChart, type WorkbookSnapshot } from "../../index";
import { defaultWorkbookChartAnchor } from "../../presentation/chart/model";

const categories = parseWorkbookRange("orders", "A2:A3");
const amounts = parseWorkbookRange("orders", "B2:B3");
const other = parseWorkbookRange("orders", "C2:C3");
const label = { sheetId: "orders", row: 0, column: 1 };
const anchor = defaultWorkbookChartAnchor(parseWorkbookRange("dashboard", "A1"));
const chart: WorkbookChart = {
  id: "233fb0ef-efd1-4dca-89f7-e7b9f53adafe", anchor, title: "Receipts", type: "column",
  legend: "bottom", grouping: "standard", dataLabels: false, blankPolicy: "gap", showHidden: false,
  binding: { categories, series: [{ nameCell: label, values: amounts }, { name: "Other", values: other }] }
};
const scatter: WorkbookChart = {
  ...chart, id: "c642308d-992f-4ba2-b161-ede16e407f63", type: "scatter", scatterStyle: "smoothMarker",
  binding: { series: [{ xValues: amounts, values: other }] }
};
const seed: WorkbookSnapshot = {
  id: "transfers", name: "Ledger", version: 1, revision: 0,
  sheets: [
    { id: "orders", name: "Orders", cells: [
      { row: 0, column: 1, input: { kind: "value", value: "Net" } },
      { row: 1, column: 1, input: { kind: "value", value: 20 } },
      { row: 2, column: 1, input: { kind: "value", value: 30 } }
    ] },
    { id: "archive", name: "Archive", cells: [] },
    { id: "dashboard", name: "Dashboard", cells: [] }
  ],
  definedNames: [
    { id: "net", name: "Net", scopeSheetId: "orders", hidden: true, comment: "Source", target: { kind: "range", range: amounts } },
    { id: "block", name: "Block", target: { kind: "range", range: parseWorkbookRange("orders", "A2:C3") } }
  ],
  charts: [chart, scatter]
};
const cut = { name: "moveCells", target: parseWorkbookRange("archive", "C4:D6"), params: { sourceSheetId: "orders", source: "A1:B3" } };
const request = { operationId: "cut", baseRevision: 0, commands: [cut] };

it("moves complete chart vectors and label cells independently of the frame and keeps a name's original scope", async () => {
  const workbook = await openWorkbook(seed);
  try {
    const before = workbook.snapshot();
    const values = parseWorkbookRange("archive", "D5:D6");
    const receipt = await workbook.commit(workbook.prepare(request).id);
    expect(receipt.definedNameChanges).toHaveLength(1);
    expect(receipt.chartChanges).toHaveLength(2);
    const after = workbook.snapshot();
    expect(after.definedNames).toEqual([
      { ...before.definedNames![0], target: { kind: "range", range: values } }, before.definedNames![1]
    ]);
    expect(after.charts).toMatchObject([
      { ...chart, binding: { categories: parseWorkbookRange("archive", "C5:C6"), series: [
        { nameCell: { sheetId: "archive", row: 3, column: 3 }, values }, { name: "Other", values: other }
      ] } },
      { ...scatter, binding: { series: [{ xValues: values, values: other }] } }
    ]);
    await workbook.undo("undo");
    expect(workbook.snapshot()).toMatchObject({ charts: before.charts, definedNames: before.definedNames, sheets: before.sheets });
    await workbook.redo("redo");
    expect(workbook.snapshot()).toMatchObject({ charts: after.charts, definedNames: after.definedNames, sheets: after.sheets });
  } finally { await workbook.close(); }
});

it("keeps partially covered vectors, shifting only a fully selected series label for an overlapping cut", async () => {
  const workbook = await openWorkbook(seed);
  try {
    const before = workbook.snapshot();
    const receipt = await workbook.commit(workbook.prepare({ ...request, commands: [
      { ...cut, params: { ...cut.params, source: "B1:B2" }, target: parseWorkbookRange("orders", "B2:B3") }
    ] }).id);
    expect(receipt.chartChanges).toHaveLength(1);
    expect(workbook.charts()[0]?.binding).toMatchObject({ categories, series: [
      { nameCell: { ...label, row: 1 }, values: amounts }, { values: other }
    ] });
    expect(workbook.snapshot().definedNames).toEqual(before.definedNames);
  } finally { await workbook.close(); }
});

it.each(["name", "chart"])("checks %s permissions at preview and commit without moving any cells on denial", async kind => {
  let allowed = false;
  const workbook = await openWorkbook({ ...seed, ...(kind === "chart" ? { definedNames: [] } : { charts: [] }) }, {
    authorizeWrite: ranges => allowed || ranges.every(range => range.sheetId !== "dashboard")
  });
  try {
    const before = workbook.snapshot();
    expect(() => workbook.prepare(request)).toThrow(expect.objectContaining({ code: "permission-denied" }));
    allowed = true;
    const candidate = workbook.prepare(request);
    allowed = false;
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.snapshot()).toEqual(before);
  } finally { await workbook.close(); }
});

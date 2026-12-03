import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookColumns, type WorkbookCell, type WorkbookCommandCall, type WorkbookSnapshot } from "../index";

const data = [
  ["Region", "Subtotal", "Code"], ["East", 120, "0007"], ["Eastern", 180, "0008"], ["East", 180, "0009"],
  ["West", 175, "0010"], ["North", 75, "0011"], ["West", 175, "0010"]
];
const conditions = [["Region", "Subtotal", "Subtotal"], ["=East", ">=150", "<200"], ["=West", ">100", null]];
const fixture: WorkbookSnapshot = { version: 1, revision: 0, id: "advanced", name: "Orders", sheets: [
  { id: "orders", name: "Orders", cells: [...cells(data, 0), ...cells(conditions, 5)] },
  { id: "report", name: "Report", cells: cells([["Code", "Region"], ["existing", null]], 0) }
] };
const criteria = "F1:H3";
const target = parseWorkbookRange("orders", "A1:C7");

/** @param matrix - Typed cell values. @param first - Zero-based start column.
 * @returns Sparse fixture inputs. */
function cells(matrix: readonly (readonly (string | number | null)[])[], first: number) {
  return matrix.flatMap((line, row) => line.flatMap((value, index) =>
    value === null ? [] : [{ row, column: first + index, input: { kind: "value", value } satisfies WorkbookCell }]));
}

it("applies grouped criteria to row visibility, checks complete row permissions, and reapplies from the current criteria", async () => {
  let allowVisibility = false;
  const workbook = await openWorkbook(fixture, { authorizeWrite: ranges => allowVisibility || ranges.every(range => range.endColumn < workbookColumns - 1) });
  /** @param name - Workbook command. @param params - Optional command settings. @param range - Destination range.
   * @returns Prepared edit at the latest revision. */
  const prepare = (name: string, params: unknown = {}, range = target) => workbook.prepare({ baseRevision: workbook.revision,
    operationId: `${name}-${workbook.revision}`, commands: [{ name, target: range, params }] });
  try {
    expect(() => prepare("setAdvancedWorksheetFilter", { criteria, uniqueOnly: true })).toThrow(expect.objectContaining({ code: "permission-denied" }));
    allowVisibility = true;
    const first = prepare("setAdvancedWorksheetFilter", { criteria, uniqueOnly: true });
    expect(first).toMatchObject({ changedCells: 0, filterEffects: [{ after: { hiddenRows: 4 } }] });
    expect(workbook.autoFilter("orders")).toBeNull();
    await workbook.commit(first.id);
    expect(workbook.autoFilter("orders")).toMatchObject({ range: target, columns: [], hiddenRows: [1, 2, 5, 6],
      advanced: { criteria: parseWorkbookRange("orders", criteria), uniqueOnly: true } });
    await workbook.commit(prepare("setCells", { value: "Eastern" }, parseWorkbookRange("orders", "F2")).id);
    expect(workbook.filteredRows("orders")).toEqual([1, 2, 5, 6]);
    await workbook.commit(prepare("reapplyWorksheetFilter").id);
    expect(workbook.filteredRows("orders")).toEqual([1, 3, 5, 6]);
    await workbook.commit(prepare("clearWorksheetFilter").id);
    expect(workbook.autoFilter("orders")).toBeNull();
    await workbook.undo("undo-clear-advanced");
    expect(workbook.filteredRows("orders")).toEqual([1, 3, 5, 6]);
  } finally { await workbook.close(); }
});

it("copies the same matches in requested field order and requires authority for the actual expanded result", async () => {
  let allowDestination = false;
  const workbook = await openWorkbook(fixture, { authorizeWrite: ranges => ranges.every(range => range.sheetId === "report"
    && (allowDestination || range.endRow < 2)) });
  const before = workbook.snapshot().sheets;
  const options = { criteria, uniqueOnly: true, destination: { sheetId: "report", headers: "A1:B1", overwrite: true } };
  /** @param params - Copy options. @returns The exact table edit at the current revision. */
  const prepare = (params: unknown) => workbook.prepare({ operationId: `copy-${workbook.revision}`, baseRevision: workbook.revision,
    commands: [{ name: "copyAdvancedFilterResults", target, params } satisfies WorkbookCommandCall] });
  try {
    expect(workbook.previewTableAssembly(target, { kind: "copyAdvancedFilterResults", options })).toMatchObject({
      sources: [target, parseWorkbookRange("orders", criteria)], dataRows: 2, collisions: 1,
      outputs: [{ target: parseWorkbookRange("report", "A1:B3") }]
    });
    expect(() => prepare(options)).toThrow(expect.objectContaining({ code: "permission-denied" }));
    expect(workbook.revision).toBe(0);
    allowDestination = true;
    expect(() => prepare({ ...options, destination: { ...options.destination, overwrite: false } })).toThrow(/overwrite/iu);
    expect(() => prepare({ ...options, expectedDataRows: 1 })).toThrow(expect.objectContaining({ code: "stale-revision" }));
    await workbook.commit(prepare(options).id);
    expect(workbook.readCell({ sheetId: "report", row: 1, column: 0 }).result).toEqual({ status: "value", value: "0009" });
    expect(workbook.readCell({ sheetId: "report", row: 2, column: 1 }).result).toEqual({ status: "value", value: "West" });
    expect(workbook.autoFilter("orders")).toBeNull();
    await workbook.undo("undo-advanced-copy");
    expect(workbook.snapshot().sheets).toEqual(before);
  } finally { await workbook.close(); }
});

it("reports uncalculated comparison cells instead of dropping those records from the copy preview", async () => {
  const orders = fixture.sheets[0]!;
  const workbook = await openWorkbook({ ...fixture, sheets: [{ ...orders, cells: orders.cells.map(cell => cell.row === 3 && cell.column === 1
    ? { ...cell, input: { kind: "formula", formula: "=90*2" } } : cell) }, fixture.sheets[1]!] });
  try {
    const options = { criteria, destination: { sheetId: "report", start: "D1" } };
    expect(() => workbook.previewTableAssembly(target, { kind: "copyAdvancedFilterResults", options }))
      .toThrow(expect.objectContaining({ code: "calculation-unavailable" }));
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../index";

const target = parseWorkbookRange("orders", "A1:C7");
const seed: WorkbookSnapshot = {
  id: "filter-export", name: "Orders", version: 1, revision: 0, sheets: [{
    id: "orders", name: "Orders",
    cells: [
      ["Region", "Amount", "Internal"], ["North", 10, "private"], ["NORTH", 20, "private"],
      ["South", 30, "private"], ["Excluded", 40, "private"], [null, 50, "private"], ["Hidden", 60, "private"]
    ].flatMap((values, row) => values.flatMap((value, column) => value === null ? [] : [
      { row, column, input: { kind: "value" as const, value } }
    ])),
    autoFilter: { range: target, columns: [{ column: 0, rule: { kind: "values", values: ["North", "South", "Hidden"], blanks: true } }], hiddenRows: [4] },
    dimensions: { rows: [{ first: 6, last: 6, hidden: true }], columns: [{ first: 2, last: 2, hidden: true }] },
    formats: [{ row: 5, column: 1, format: { numberFormat: "0.00" } }]
  }]
};

it("exports the published visible rows and uses filter labels for grouping and counts", async () => {
  const workbook = await openWorkbook(seed, { isEditable: () => false });
  try {
    const rows = { kind: "exportFilterResults", options: { column: "A", mode: "rows" } } as const;
    expect(workbook.previewTableAssembly(target, rows)).toMatchObject({ dataRows: 4, skippedRows: 2, outputs: [{ rows: 5, columns: 2 }] });
    const [copy] = workbook.tableAssemblyCopies(target, rows);
    expect(copy?.sheets[0]?.cells.map(({ input }) => input)).toEqual(
      ["Region", "Amount", "North", 10, "NORTH", 20, "South", 30, 50].map(value => ({ kind: "value", value }))
    );
    expect(copy?.sheets[0]?.formats).toContainEqual({ row: 4, column: 1, format: { numberFormat: "0.00" } });
    const groups = workbook.tableAssemblyCopies(target, { ...rows, options: { ...rows.options, mode: "groups" } });
    expect(groups.map(({ name }) => name)).toEqual(["North", "South", "空白"]);
    expect(groups[0]?.sheets[0]?.cells).toContainEqual({ row: 2, column: 0, input: { kind: "value", value: "NORTH" } });
    const [counts] = workbook.tableAssemblyCopies(target, { ...rows, options: { ...rows.options, mode: "chart" } });
    expect(counts?.charts?.[0]).toMatchObject({ type: "column", binding: { categories: { endRow: 3 }, series: [{ values: { endRow: 3 } }] } });
    expect(counts?.sheets[0]?.cells).toContainEqual({ row: 1, column: 2, input: { kind: "value", value: 0.5 } });
    expect(workbook.revision).toBe(0);
    expect(() => workbook.prepare({ operationId: "viewer", baseRevision: 0, commands: [
      { name: rows.kind, target, params: rows.options }
    ] })).toThrow(/write permission/u);
  } finally { await workbook.close(); }
});

it("publishes a count table and chart together, rechecking authority before commit", async () => {
  let allow = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: ranges => allow && ranges.every(range => range.sheetId !== "orders") });
  try {
    const candidate = workbook.prepare({ operationId: "counts", baseRevision: 0, commands: [
      { name: "exportFilterResults", target, params: { column: "A", mode: "chart" } }
    ] });
    expect(candidate).toMatchObject({ chartChanges: [{ after: { type: "column" } }], tableAssemblyEffects: [{ dataRows: 3, skippedRows: 2 }] });
    allow = false;
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.worksheets()).toHaveLength(1);
    allow = true;
    await workbook.commit(candidate.id);
    expect(workbook.worksheets().map(sheet => sheet.name)).toEqual(["Orders", "筛选计数"]);
    expect(workbook.charts()).toHaveLength(1);
    await workbook.undo("undo-counts");
    expect(workbook.worksheets()).toHaveLength(1);
    expect(workbook.charts()).toHaveLength(0);
    await workbook.redo("redo-counts");
    expect(workbook.charts()).toHaveLength(1);
    expect(workbook.filteredRows("orders")).toEqual([4]);
  } finally { await workbook.close(); }
});

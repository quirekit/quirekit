import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot, type WorkbookValue } from "../index";

/** @param rows - Visible rectangular records. @returns Sparse literal inputs for a fixture. */
function cells(rows: readonly (readonly (WorkbookValue | null)[])[]) {
  return rows.flatMap((row, index) => row.flatMap((value, column) => value === null ? [] : [{ row: index, column, input: { kind: "value" as const, value } }]));
}

let operations = 0;
/** @param workbook - Open test workbook. @param command - Native command. @returns Detached candidate. */
function prepare(workbook: WorkbookSession, command: WorkbookCommandCall) {
  return workbook.prepare({ operationId: "assemble-" + ++operations, baseRevision: workbook.revision, commands: [command] });
}

/** @param workbook - Open test workbook. @param sheetId - Workbook identity. @param address - A1 coordinate.
 * @returns Exact scalar input at that address. */
function read(workbook: WorkbookSession, sheetId: string, address: string) {
  const { startRow: row, startColumn: column } = parseWorkbookRange(sheetId, address);
  return workbook.readCell({ sheetId, row, column }).input;
}

it("previews and exports only the explicit values using the same filter for native writes", async () => {
  const target = parseWorkbookRange("orders", "A1:C6");
  const workbook = await openWorkbook({ id: "filter-copy", name: "Orders", revision: 0, version: 1, sheets: [
    { id: "orders", name: "Orders", cells: cells([
      ["Region", "Order", "Amount"], ["East", "0007", 12.5], ["West", "0008", 20],
      ["EAST", "0009", 30], ["East", "0010", 40], [null, "0011", 50]
    ]), formats: [{ row: 1, column: 2, format: { numberFormat: "0.00", bold: true } }] }
  ] });
  try {
    const options = { column: "A", mode: "rows" as const, selection: { values: ["east"], blanks: false } };
    const action = { kind: "exportFilterResults" as const, options };
    const preview = workbook.previewTableAssembly(target, action, [4]);
    expect(preview).toMatchObject({ dataRows: 2, skippedRows: 3 });
    const [copy] = workbook.tableAssemblyCopies(target, action, [4]);
    expect(copy!.sheets[0]!.cells.filter(cell => cell.column === 1).map(cell => cell.input)).toEqual([
      { kind: "value", value: "Order" }, { kind: "value", value: "0007" }, { kind: "value", value: "0009" }
    ]);
    expect(copy!.sheets[0]!.formats).toContainEqual({ row: 1, column: 2, format: { numberFormat: "0.00", bold: true } });
    expect(workbook.revision).toBe(0);
    const candidate = prepare(workbook, { name: "exportFilterResults", target, params: options });
    const receipt = await workbook.commit(candidate.id);
    expect(receipt.tableAssemblyEffects?.[0]?.dataRows).toBe(3);
    await workbook.undo("undo-explicit-filter");
    expect(workbook.worksheets().map(sheet => sheet.id)).toEqual(["orders"]);
  } finally { workbook.close(); }
});

it("splits by typed values in source order and removes all generated tables on undo", async () => {
  const target = parseWorkbookRange("orders", "A1:B8");
  const workbook = await openWorkbook({ id: "split", name: "Orders", revision: 0, version: 1, dateSystem: "1904", sheets: [
    { id: "orders", name: "Orders", cells: cells([
      ["Group", "Amount"], ["7", 1], [7, 2], ["A/B", 3], ["A\\B", 4], ["Filter", 5], [null, 6], [null, null]
    ]), formats: [{ row: 2, column: 1, format: { numberFormat: "yyyy-mm-dd", bold: true } }],
    autoFilter: { range: target, columns: [{ column: 0, rule: { kind: "custom", join: "all", conditions: [{ operator: "ne", value: "Filter" }] } }], hiddenRows: [5] } },
    { id: "reserved", name: "7", cells: [] }
  ] });
  try {
    const options = { column: "A", includeBlankKeys: false };
    const preview = workbook.previewTableAssembly(target, { kind: "splitTable", options });
    expect(preview).toMatchObject({ dataRows: 4, skippedRows: 3, outputs: [
      { name: "7 (2)", group: { status: "value", value: "7" }, rows: 2 },
      { name: "7 (3)", group: { status: "value", value: 7 } },
      { name: "A B" }, { name: "A B (2)" }
    ] });
    const copies = workbook.tableAssemblyCopies(target, { kind: "splitTable", options: { ...options, includeHidden: true, includeBlankKeys: true } });
    expect(copies.map(copy => copy.name)).toEqual(["7 (2)", "7 (3)", "A B", "A B (2)", "Filter", "Blank"]);
    expect(copies[1]).toMatchObject({ dateSystem: "1904", sheets: [{ formats: [{ row: 1, column: 1, format: { numberFormat: "yyyy-mm-dd" } }] }] });
    const candidate = prepare(workbook, { name: "splitTable", target, params: options });
    expect(candidate).toMatchObject({ risk: "policy", changedCells: 16, tableAssemblyEffects: [{ dataRows: 4 }] });
    expect(workbook.revision).toBe(0);
    const receipt = await workbook.commit(candidate.id);
    const ids = receipt.tableAssemblyEffects![0]!.targets.map(range => range.sheetId);
    expect(workbook.worksheets().map(sheet => sheet.name)).toEqual(["Orders", "7 (2)", "7 (3)", "A B", "A B (2)", "7"]);
    expect(read(workbook, ids[0]!, "A2")).toEqual({ kind: "value", value: "7" });
    expect(read(workbook, ids[1]!, "A2")).toEqual({ kind: "value", value: 7 });
    expect(workbook.readFormat({ sheetId: ids[1]!, row: 1, column: 1 })).toEqual({ numberFormat: "yyyy-mm-dd", bold: true });
    await workbook.undo("undo-split");
    expect(workbook.worksheets().map(sheet => sheet.id)).toEqual(["orders", "reserved"]);
    await workbook.redo("redo-split");
    expect(workbook.worksheets().slice(1, 5).map(sheet => sheet.id)).toEqual(ids);
    expect(read(workbook, "orders", "B6")).toEqual({ kind: "value", value: 5 });
  } finally { await workbook.close(); }
});

it("makes a linked summary with typed data, explicit metrics, and independent file formulas", async () => {
  const workbook = await openWorkbook({ id: "summary-report", name: "Orders", version: 1, revision: 0, sheets: [
    { id: "source", name: "O'Brien", cells: cells([["ID", "Amount", "Done"], ["0007", 125, true], ["0008", 50, false],
      ["0009", 75, null], ["0010", "13", true]]), dimensions: { rows: [{ first: 2, last: 2, hidden: true }], columns: [] } },
    { id: "reserved", name: "Summary", cells: [] }
  ] });
  const target = parseWorkbookRange("source", "A1:C5");
  const options = { name: "Summary", columns: ["C", "A", "B"], valueColumns: ["B"], includeHidden: false,
    metrics: ["sum", "average"] as const };
  try {
    const preview = workbook.previewTableAssembly(target, { kind: "createSummaryReport", options });
    expect(preview).toMatchObject({ dataRows: 3, skippedRows: 1, outputs: [{ name: "Summary (2)", rows: 6, columns: 4,
      sample: [[{ value: "Done" }, { value: "ID" }, { value: "Amount" }, { value: "来源" }],
        [{ value: true }, { value: "0007" }, { value: 125 }, { value: "O'Brien!A2:C2" }], [{ value: null }, { value: "0009" }, { value: 75 }, { value: "O'Brien!A4:C4" }],
        [{ value: true }, { value: "0010" }, { value: "13" }, { value: "O'Brien!A5:C5" }]],
      summary: [{ row: 4, cells: [{ column: 2, value: { value: 200 } }] }, { row: 5, cells: [{ column: 2, value: { value: 100 } }] }] }] });
    expect(() => workbook.previewTableAssembly(target, { kind: "createSummaryReport", options: { ...options, valueColumns: ["D"] } })).toThrow();
    const candidate = prepare(workbook, { name: "createSummaryReport", target, params: options });
    expect(candidate).toMatchObject({ tableAssemblyEffects: [{ kind: "createSummaryReport", dataRows: 3, collisions: 0 }] });
    expect(workbook.worksheets()).toHaveLength(2);
    await workbook.commit(candidate.id);
    const id = workbook.worksheets().find(sheet => sheet.name === "Summary (2)")!.id;
    expect(read(workbook, id, "B2")).toEqual({ kind: "formula", formula: `=IF(ISBLANK('O''Brien'!$A$2),"",'O''Brien'!$A$2)` });
    expect(read(workbook, id, "C6")).toEqual({ kind: "formula", formula: "=AVERAGE(C2:C4)" });
    expect(workbook.readCell({ sheetId: id, row: 2, column: 3 }).hyperlink).toMatchObject({ target: { range: parseWorkbookRange("source", "A4:C4") } });
    await workbook.undo("undo-summary");
    expect(workbook.worksheets()).toHaveLength(2);

    const [copy] = workbook.tableAssemblyCopies(target, { kind: "createSummaryReport", options });
    expect(copy?.sheets[0]?.cells).toEqual(expect.arrayContaining([
      { row: 1, column: 1, input: { kind: "value", value: "0007" } }, { row: 1, column: 2, input: { kind: "value", value: 125 } },
      { row: 4, column: 2, input: { kind: "formula", formula: "=SUM(C2:C4)" } }
    ]));
  } finally { await workbook.close(); }
});

const mergeSeed: WorkbookSnapshot = { id: "combine", name: "Orders", revision: 0, version: 1, sheets: [
  { id: "first", name: "East", cells: cells([
    ["Sales", null, null], ["Item", "Amount", "Date"], ["A", 10, null], ["A", "10", null], ["B", 12, 1]
  ]), formats: [{ row: 4, column: 2, format: { numberFormat: "yyyy-mm-dd" } }] },
  { id: "second", name: "West", cells: cells([
    ["Monthly", null, "Notes"], [" amount ", "ITEM", "Extra"], [10, "a", null], [30, "C", "=1+1"]
  ]) },
  { id: "out", name: "Output", cells: [{ row: 4, column: 3, input: { kind: "value", value: "reserved" } },
    { row: 7, column: 6, input: { kind: "value", value: "outside" } }] }
] };

it("aligns title rows, deduplicates by typed data and authorizes only the exact output", async () => {
  let allowed = true;
  const workbook = await openWorkbook(mergeSeed, { authorizeWrite: ranges => allowed
    && ranges.every(range => range.sheetId === "out" && range.startRow === 2 && range.endRow === 7 && range.endColumn === 5) });
  const target = parseWorkbookRange("first", "A1");
  const options = {
    headers: 2, align: "title" as const, deduplicate: true, sourceColumn: "Source",
    sources: [{ sheetId: "first", range: "A1:C5" }, { sheetId: "second", range: "A1:C4" }],
    destination: { kind: "range" as const, sheetId: "out", start: "B3" }
  };
  try {
    const preview = workbook.previewTableAssembly(target, { kind: "mergeTables", options });
    expect(preview).toMatchObject({ dataRows: 4, skippedRows: 1, collisions: 1, outputs: [{ rows: 6, columns: 5, headers: 2,
      target: parseWorkbookRange("out", "B3:F8") }] });
    expect(() => prepare(workbook, { name: "mergeTables", target, params: options })).toThrow(/confirm overwrite/u);
    const candidate = prepare(workbook, { name: "mergeTables", target, params: { ...options, destination: { ...options.destination, overwrite: true } } });
    allowed = false;
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(read(workbook, "out", "D5")).toEqual({ kind: "value", value: "reserved" });
    allowed = true;
    await workbook.commit(candidate.id);
    expect(read(workbook, "out", "E3")).toEqual({ kind: "value", value: "Notes" });
    expect(read(workbook, "out", "D5")).toBeNull();
    expect(read(workbook, "out", "C6")).toEqual({ kind: "value", value: "10" });
    expect(read(workbook, "out", "E8")).toEqual({ kind: "value", value: "=1+1" });
    expect(read(workbook, "out", "F8")).toEqual({ kind: "value", value: "West" });
    expect(read(workbook, "out", "G8")).toEqual({ kind: "value", value: "outside" });
    expect(workbook.readFormat({ sheetId: "out", row: 6, column: 3 }).numberFormat).toBe("yyyy-mm-dd");
    await workbook.undo("undo-merge");
    expect(read(workbook, "out", "D5")).toEqual({ kind: "value", value: "reserved" });
    await workbook.redo("redo-merge");
    expect(read(workbook, "out", "D5")).toBeNull();
    expect(() => workbook.previewTableAssembly(target, { kind: "mergeTables", options: { ...options, contents: "links",
      destination: { kind: "range", sheetId: "first", start: "B2" } } })).toThrow(/outside the source/u);
  } finally { await workbook.close(); }
});

it("blocks write preparation in a read-only workbook while allowing reviewed data copies", async () => {
  const workbook = await openWorkbook(mergeSeed, { isEditable: () => false });
  const target = parseWorkbookRange("first", "A1:C5");
  const action = { kind: "splitTable" as const, options: { headers: 2, column: "A" } };
  try {
    expect(workbook.previewTableAssembly(target, action).outputs).toHaveLength(2);
    expect(workbook.tableAssemblyCopies(target, action)).toHaveLength(2);
    expect(() => prepare(workbook, { name: "splitTable", target, params: action.options })).toThrow(/write permission/u);
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

it("reapplies a saved merge to the same worksheet and undoes a shrinking result with its exact former extent", async () => {
  let allowTail = true;
  const workbook = await openWorkbook({ id: "remerge", name: "Receipts", version: 1, revision: 0, sheets: [
    { id: "north", name: "North", cells: cells([["Order", "Amount"], ["0007", 20], ["0008", 30]]) },
    { id: "south", name: "South", cells: cells([["Amount", "Order"], [40, "0009"]]) }
  ] }, { authorizeWrite: ranges => allowTail || ranges.every(range => range.sheetId === "north" || range.sheetId === "south" || range.endRow < 3) });
  try {
    const at = parseWorkbookRange("north", "A1");
    const created = await workbook.commit(prepare(workbook, { name: "mergeTables", target: at, params: {
      sources: [{ sheetId: "north", range: "A1:B3" }, { sheetId: "south", range: "A1:B2" }],
      align: "title", deduplicate: true, sourceColumn: "Source", followSourceRows: true, destination: { kind: "sheet", name: "Receipts" }
    } }).id);
    const result = created.tableAssemblyEffects![0]!.targets[0]!;
    const target = parseWorkbookRange(result.sheetId, "A1");
    expect(workbook.tableMergeRecipes()).toHaveLength(1);
    await workbook.commit(prepare(workbook, { name: "setCells", target: parseWorkbookRange(result.sheetId, "D4"), params: { value: "Keep me" } }).id);
    await workbook.commit(prepare(workbook, { name: "setCells", target: parseWorkbookRange("north", "A3:B3"), params: { cells: [[null, null]] } }).id);
    await workbook.commit(prepare(workbook, { name: "setCells", target: parseWorkbookRange("south", "A3:B3"), params: {
      cells: [[{ kind: "value", value: 40 }, { kind: "value", value: "0009" }]]
    } }).id);
    await workbook.commit(prepare(workbook, { name: "renameWorksheet", target: parseWorkbookRange("south", "A1"), params: { name: "South 2027" } }).id);

    const preview = workbook.previewTableAssembly(target, { kind: "remergeTables", options: {} });
    expect(preview).toMatchObject({ sources: [{ endRow: 2 }, { endRow: 2 }], dataRows: 2, collisions: 12, skippedRows: 2,
      outputs: [{ name: "Receipts", rows: 3, columns: 3 }], cleared: [parseWorkbookRange(result.sheetId, "A4:C4")] });
    expect(() => prepare(workbook, { name: "remergeTables", target, params: {} })).toThrow(/overwrite/iu);
    allowTail = false;
    expect(() => prepare(workbook, { name: "remergeTables", target, params: { overwrite: true } })).toThrow(/permission/iu);
    allowTail = true;
    const candidate = prepare(workbook, { name: "remergeTables", target, params: { overwrite: true } });
    expect(read(workbook, result.sheetId, "A4")).toEqual({ kind: "value", value: "0009" });
    const receipt = await workbook.commit(candidate.id);
    expect(receipt.tableAssemblyEffects?.[0]).toMatchObject({ kind: "remergeTables", cleared: [parseWorkbookRange(result.sheetId, "A4:C4")] });
    expect(read(workbook, result.sheetId, "A3")).toEqual({ kind: "value", value: "0009" });
    expect(read(workbook, result.sheetId, "C3")).toEqual({ kind: "value", value: "South 2027" });
    expect(read(workbook, result.sheetId, "A4")).toBeNull();
    expect(read(workbook, result.sheetId, "D4")).toEqual({ kind: "value", value: "Keep me" });
    expect(workbook.tableMergeRecipes()[0]?.output.endRow).toBe(2);
    await workbook.undo("undo-remerge");
    expect(read(workbook, result.sheetId, "A4")).toEqual({ kind: "value", value: "0009" });
    expect(workbook.tableMergeRecipes()[0]?.output.endRow).toBe(3);
    await workbook.redo("redo-remerge");
    expect(read(workbook, result.sheetId, "A4")).toBeNull();
    expect(workbook.tableMergeRecipes()[0]?.output.endRow).toBe(2);
  } finally { await workbook.close(); }
});

it("refreshes an automatic merge with its source edit and protects cells outside the generated result", async () => {
  let protectResult = false;
  const workbook = await openWorkbook({ id: "auto-merge", name: "Orders", version: 1, revision: 0, sheets: [
    { id: "north", name: "North", cells: cells([["Order", "Amount"], ["0007", 20]]) },
    { id: "south", name: "South", cells: cells([["Order", "Amount"], ["0008", 30]]) }
  ] }, { authorizeWrite: ranges => !protectResult || ranges.every(range => ["north", "south"].includes(range.sheetId) || range.endRow === 0) });
  try {
    const created = await workbook.commit(prepare(workbook, { name: "mergeTables", target: parseWorkbookRange("north", "A1"), params: {
      sources: [{ sheetId: "north", range: "A1:B2" }, { sheetId: "south", range: "A1:B2" }],
      autoRefresh: true, followSourceRows: true, deduplicate: true
    } }).id);
    const { sheetId } = created.tableAssemblyEffects![0]!.targets[0]!;
    const amount = { name: "setCells", target: parseWorkbookRange("north", "B2"), params: { value: 40 } };
    const candidate = prepare(workbook, amount);
    expect(candidate.tableAssemblyEffects?.[0]).toMatchObject({ kind: "remergeTables", targets: [parseWorkbookRange(sheetId, "A1:B3")] });
    await workbook.commit(candidate.id);
    expect(read(workbook, sheetId, "B2")).toEqual({ kind: "value", value: 40 });
    await workbook.undo("undo-auto-merge");
    expect(read(workbook, "north", "B2")).toEqual({ kind: "value", value: 20 });
    expect(read(workbook, sheetId, "B2")).toEqual({ kind: "value", value: 20 });
    await workbook.redo("redo-auto-merge");
    expect(read(workbook, sheetId, "B2")).toEqual({ kind: "value", value: 40 });

    const add = { name: "setCells", target: parseWorkbookRange("north", "A3:B3"), params: {
      cells: [[{ kind: "value", value: "0009" }, { kind: "value", value: 60 }]]
    } };
    const note = { name: "setCells", target: parseWorkbookRange(sheetId, "A4"), params: { value: "保留" } };
    await workbook.commit(prepare(workbook, note).id);
    expect(() => prepare(workbook, add)).toThrow(/automatic merge/i);
    expect(read(workbook, "north", "A3")).toBeNull();
    expect(read(workbook, sheetId, "A4")).toEqual({ kind: "value", value: "保留" });
    await workbook.undo("remove-result-note");
    await workbook.commit(prepare(workbook, add).id);
    expect(read(workbook, sheetId, "A3")).toEqual({ kind: "value", value: "0009" });
    expect(read(workbook, sheetId, "A4")).toEqual({ kind: "value", value: "0008" });
    expect(workbook.tableMergeRecipes()[0]!.output.endRow).toBe(3);

    protectResult = true;
    expect(() => prepare(workbook, { ...amount, params: { value: 50 } })).toThrow(/permission/iu);
    await workbook.commit(prepare(workbook, {
      name: "setMergeAutoRefresh", target: parseWorkbookRange(sheetId, "A1"), params: { enabled: false }
    }).id);
    await workbook.commit(prepare(workbook, { ...amount, params: { value: 50 } }).id);
    expect(read(workbook, sheetId, "B2")).toEqual({ kind: "value", value: 40 });
    expect(workbook.tableMergeRecipes()[0]!.options.autoRefresh).toBe(false);
  } finally { workbook.close(); }
});

it("maps saved anchors across row insertions and brings back the association when source deletion is undone", async () => {
  const workbook = await openWorkbook({ id: "move-recipe", name: "Orders", version: 1, revision: 0, sheets: [
    { id: "north", name: "North", cells: cells([["Order", "Amount"], ["0007", 20]]) },
    { id: "south", name: "South", cells: cells([["Order", "Amount"], ["0008", 30]]) }
  ] });
  try {
    const at = parseWorkbookRange("north", "A1");
    const merged = await workbook.commit(prepare(workbook, { name: "mergeTables", target: at, params: {
      sources: [{ sheetId: "north", range: "A1:B2" }, { sheetId: "south", range: "A1:B2" }]
    } }).id);
    const { sheetId } = merged.tableAssemblyEffects![0]!.targets[0]!;
    await workbook.commit(prepare(workbook, { name: "insertRows", target: at, params: {} }).id);
    await workbook.commit(prepare(workbook, { name: "insertRows", target: parseWorkbookRange(sheetId, "A1"), params: {} }).id);
    const target = parseWorkbookRange(sheetId, "A2");
    expect(workbook.tableMergeRecipes()).toMatchObject([{
      output: parseWorkbookRange(sheetId, "A2:B4"),
      options: { sources: [{ sheetId: "north", range: "A2:B3" }, { sheetId: "south", range: "A1:B2" }] }
    }]);
    const stale = prepare(workbook, { name: "remergeTables", target, params: { overwrite: true } });
    await workbook.commit(prepare(workbook, { name: "setCells", target: parseWorkbookRange("north", "B3"), params: { value: 44 } }).id);
    await expect(workbook.commit(stale.id)).rejects.toMatchObject({ code: "stale-revision" });
    expect(read(workbook, sheetId, "B3")).toEqual({ kind: "value", value: 20 });

    await workbook.commit(prepare(workbook, { name: "deleteWorksheet", target: parseWorkbookRange("south", "A1"), params: {} }).id);
    expect(workbook.tableMergeRecipes()).toHaveLength(0);
    await workbook.undo("restore-merge-source");
    const candidate = prepare(workbook, { name: "remergeTables", target, params: { overwrite: true } });
    await workbook.commit(candidate.id);
    expect(read(workbook, sheetId, "B3")).toEqual({ kind: "value", value: 44 });
    expect(read(workbook, sheetId, "A1")).toBeNull();
  } finally { await workbook.close(); }
});

it("keeps automatic merge changes in the same fill history when the mode changes", async () => {
  const workbook = await openWorkbook({ id: "fill-auto-merge", name: "Orders", version: 1, revision: 0, sheets: [
    { id: "north", name: "North", cells: cells([["Amount"], [1], [2]]) },
    { id: "south", name: "South", cells: cells([["Amount"], [7]]) }
  ] });
  try {
    const created = await workbook.commit(prepare(workbook, { name: "mergeTables", target: parseWorkbookRange("north", "A1"), params: {
      sources: [{ sheetId: "north", range: "A1:A3" }, { sheetId: "south", range: "A1:A2" }],
      autoRefresh: true, followSourceRows: true, deduplicate: true
    } }).id);
    const { sheetId } = created.tableAssemblyEffects![0]!.targets[0]!;
    const native = prepare(workbook, { name: "fillCells", target: parseWorkbookRange("north", "A2:A5"), params: {
      direction: "down", sourceLength: 2, mode: "series"
    } });
    await workbook.commit(native.id);
    expect(read(workbook, sheetId, "A6")).toEqual({ kind: "value", value: 7 });
    expect(workbook.tableMergeRecipes()[0]!.output.endRow).toBe(5);
    await workbook.changeFillMode({ operationId: "repeat-source", previousOperationId: native.operationId, baseRevision: workbook.revision, mode: "copy" });
    expect(read(workbook, "north", "A4")).toEqual({ kind: "value", value: 1 });
    expect(read(workbook, sheetId, "A4")).toEqual({ kind: "value", value: 7 });
    expect(read(workbook, sheetId, "A6")).toBeNull();
    expect(workbook.tableMergeRecipes()[0]!.output.endRow).toBe(3);
    await workbook.undo("undo-replaced-fill");
    expect(read(workbook, "north", "A4")).toBeNull();
    expect(read(workbook, sheetId, "A4")).toEqual({ kind: "value", value: 7 });
    await workbook.redo("redo-replaced-fill");
    expect(read(workbook, "north", "A4")).toEqual({ kind: "value", value: 1 });
    expect(workbook.tableMergeRecipes()[0]!.output.endRow).toBe(3);
  } finally { workbook.close(); }
});

it("clears an automatic result with no remaining rows and repopulates the saved anchor", async () => {
  const workbook = await openWorkbook({ id: "empty-auto-merge", name: "Orders", version: 1, revision: 0, sheets: [
    { id: "north", name: "North", cells: cells([[5]]) }, { id: "south", name: "South", cells: cells([[7]]) }
  ] });
  try {
    const target = parseWorkbookRange("north", "A1");
    const receipt = await workbook.commit(prepare(workbook, { name: "mergeTables", target, params: {
      sources: [{ sheetId: "north", range: "A1" }, { sheetId: "south", range: "A1" }], headers: 0, autoRefresh: true
    } }).id);
    const { sheetId } = receipt.tableAssemblyEffects![0]!.targets[0]!;
    const before = workbook.revision;
    const emptied = workbook.prepare({ baseRevision: before, operationId: "clear-merge-sources", commands: [
      { name: "setCells", target, params: { value: null } },
      { name: "setCells", target: parseWorkbookRange("south", "A1"), params: { value: null } }
    ] });
    await workbook.commit(emptied.id);
    expect(read(workbook, sheetId, "A1")).toBeNull();
    expect(read(workbook, sheetId, "A2")).toBeNull();
    await workbook.commit(prepare(workbook, { name: "setCells", target, params: { value: 9 } }).id);
    expect(read(workbook, sheetId, "A1")).toMatchObject({ value: 9 });
    expect(workbook.tableMergeRecipes()[0]!.options.autoRefresh).toBe(true);
  } finally { workbook.close(); }
});

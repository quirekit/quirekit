import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = { version: 1, id: "workbook", name: "Orders", revision: 0, sheets: [{
  id: "orders", name: "Orders",
  cells: ["Key", "Box", "box", " ", "001", "001", 1, 1, true, true, "TRUE"].map((value, row) => ({ row, column: 0, input: { kind: "value", value } }))
}] };
const target = parseWorkbookRange("orders", "A2:A11");
const reportId = "00000000-0000-4000-8000-000000000090";

/** @param workbook - Current revision. @param call - One workbook command. @returns Prepared candidate at that revision. */
function prepare(workbook: WorkbookSession, call: WorkbookCommandCall) {
  return workbook.prepare({ operationId: call.name + workbook.revision, baseRevision: workbook.revision, commands: [call] });
}

it("publishes a data bar without changing source values and revalidates its actual range", async () => {
  let permitted = false;
  const book = await openWorkbook(seed, { authorizeWrite: scopes => permitted || scopes.every(range => range.startColumn > 0) });
  const predicate = { kind: "dataBar", minimum: { type: "automatic" }, maximum: { type: "automatic" },
    color: "#2969b3", negativeColor: "#cb4146", axis: "automatic", gradient: false, showValue: false };
  const command: WorkbookCommandCall = { name: "setConditionalFormat", target: parseWorkbookRange("orders", "B1"),
    params: { id: "amount-bars", ranges: ["A2:A10"], predicate } };
  try {
    expect(() => prepare(book, command)).toThrow(/permission/u);
    permitted = true;
    const proposal = prepare(book, command);
    expect(book.conditionalFormats("orders")).toHaveLength(0);
    expect(proposal.conditionalFormatChanges?.[0]?.after[0]?.ranges).toEqual([parseWorkbookRange("orders", "A2:A10")]);
    await book.commit(proposal.id);
    expect(book.conditionalFormats("orders")[0]).toMatchObject({ predicate: { ...predicate, color: "#2969B3", negativeColor: "#CB4146" }, style: {} });
    expect(book.snapshot().sheets[0]?.cells).toEqual(seed.sheets[0]?.cells);
    await book.undo("remove-data-bars");
    expect(book.conditionalFormats("orders")).toHaveLength(0);
  } finally { await book.close(); }
});

it("stores conditional formats in priority order and authorizes their actual scopes through history", async () => {
  let allowed = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: scopes => allowed || scopes.every(range => range.startColumn === 1) });
  try {
    const command = { name: "setConditionalFormat", target: parseWorkbookRange("orders", "B1"),
      params: { id: "dupes", ranges: ["A2:A11"], predicate: { kind: "duplicate" }, style: { background: "#D5E6F8" } } };
    allowed = false;
    expect(() => prepare(workbook, command)).toThrow(/permission/u);
    allowed = true;
    const proposed = prepare(workbook, command);
    expect(proposed.conditionalFormatChanges?.[0]?.after[0]?.ranges).toEqual([target]);
    allowed = false;
    await expect(workbook.commit(proposed.id)).rejects.toThrow(/permission/u);
    allowed = true;
    expect(await workbook.commit(proposed.id)).toMatchObject({ changedCells: 0, revision: 1 });
    expect(workbook.readFormat({ sheetId: "orders", row: 1, column: 0 })).not.toHaveProperty("background");
    await workbook.commit(prepare(workbook, { ...command, params: {
      id: "limit", ranges: ["A2:A11"], predicate: { kind: "number", operator: "greaterThan", first: 0 },
      style: { color: "#752411", bold: false }, stopIfTrue: true
    } }).id);
    expect(workbook.conditionalFormats("orders", target).map(rule => rule.id)).toEqual(["limit", "dupes"]);
    await workbook.commit(prepare(workbook, { ...command, params: { ...command.params, position: 1 } }).id);
    expect(workbook.snapshot().sheets[0]?.conditionalFormats?.map(rule => rule.id)).toEqual(["dupes", "limit"]);
    await workbook.commit(prepare(workbook, { name: "insertRows", target: parseWorkbookRange("orders", "A3"), params: {} }).id);
    expect(workbook.conditionalFormats("orders")[0]?.ranges[0]?.endRow).toBe(11);
    await workbook.undo("undo-position");
    await workbook.undo("undo-priority");
    expect(workbook.conditionalFormats("orders").map(rule => rule.id)).toEqual(["limit", "dupes"]);
    const copy = "00000000-0000-4000-8000-000000000089";
    await workbook.commit(prepare(workbook, { name: "duplicateWorksheet", target, params: { newSheetId: copy } }).id);
    expect(workbook.conditionalFormats(copy)[1]?.ranges).toEqual([{ ...target, sheetId: copy }]);
    await workbook.commit(prepare(workbook, { name: "removeConditionalFormat", target, params: { id: "dupes" } }).id);
    expect(workbook.conditionalFormats("orders").map(rule => rule.id)).toEqual(["limit"]);
    expect(workbook.conditionalFormats(copy).map(rule => rule.id)).toEqual(["limit", "dupes"]);
  } finally { await workbook.close(); }
});

it("uses the entire signed color scale for published fills, priority and filtering", async () => {
  const sheetId = "orders", amounts = parseWorkbookRange(sheetId, "A2:A8");
  const book = await openWorkbook({ ...seed, sheets: [{ id: sheetId, name: "Orders",
    cells: ["Amount", -100, -80, -50, -30, -10, "-25", true].map((value, row) =>
      ({ row, column: 0, input: { kind: "value", value } })),
    formats: [{ row: 5, column: 0, format: { background: "#113355" } }]
  }] });
  /** @param row - Physical row. @returns Color used for data comparisons. */
  function fill(row: number) { return book.readDataColor({ sheetId, row, column: 0 }, "fill"); }
  try {
    await book.commit(prepare(book, { name: "setConditionalFormat", target: amounts, params: { id: "amount-scale",
      predicate: { kind: "colorScale", stops: [
        { type: "minimum", color: "#203060" }, { type: "percentile", value: 50, color: "#a06070" },
        { type: "maximum", color: "#f0e0a0" }
      ] }
    } }).id);
    expect([1, 2, 3, 4, 5, 6, 7].map(fill)).toEqual(["#203060", "#534366", "#A06070", "#C8A088", "#F0E0A0", null, null]);
    expect(book.filterColorChoices(amounts, "fill")).toContainEqual({ color: "#C8A088", count: 1 });
    const unpainted = { name: "setConditionalFormat", target: amounts, params: { id: "guard", stopIfTrue: true,
      predicate: { kind: "number", operator: "greaterThan", first: -15 }, style: { bold: true } } };
    await book.commit(prepare(book, unpainted).id);
    expect(fill(5)).toBe("#113355");
    await book.undo("show-scale");
    expect(fill(5)).toBe("#F0E0A0");
    await book.undo("remove-scale");
    expect(fill(5)).toBe("#113355");
  } finally { await book.close(); }
});

it("matches the displayed color across prioritized rules, sorting, filtering and reapplied visibility", async () => {
  const sheetId = "orders";
  const table = parseWorkbookRange(sheetId, "A1:B6");
  const amounts = parseWorkbookRange(sheetId, "A2:A6");
  const red = "#FEC8CE", ink = "#D73434", blue = "#CCDDFF";
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: sheetId, name: "Orders",
    cells: [["Amount", "Key"], [70, "Alpha"], [105, "Beta"], [90, "Gamma"], [140, "Epsilon"], [180, "Zeta"]]
      .flatMap((values, row) => values.map((value, column) => ({ row, column, input: { kind: "value", value } }))),
    formats: [{ row: 3, column: 0, format: { background: red } }],
    conditionalFormats: [
      { id: "stop", ranges: [amounts], predicate: { kind: "number", operator: "greaterThan", first: 150 }, style: { bold: true }, stopIfTrue: true },
      { id: "paint", ranges: [amounts], predicate: { kind: "number", operator: "greaterThan", first: 100 }, style: { color: ink, background: red }, stopIfTrue: false },
      { id: "alternate", ranges: [amounts], predicate: { kind: "average", below: true, inclusive: false }, style: { background: blue }, stopIfTrue: false }
    ]
  }] });
  try {
    expect(workbook.filterColorChoices(amounts, "fill")).toEqual([
      { color: null, count: 1 }, { color: blue, count: 2 }, { color: red, count: 2 }
    ]);
    expect(workbook.readRange(parseWorkbookRange(sheetId, "A3"), { includeFormat: true }).cells[0])
      .toMatchObject({ format: {}, conditionalColors: { fill: red, font: ink } });
    await workbook.commit(prepare(workbook, { name: "sortRows", target: table, params: { header: true,
      keys: [{ column: "A", source: "font", color: ink, position: "first" }] } }).id);
    expect(workbook.readRange(parseWorkbookRange(sheetId, "B2:B6")).cells.map(({ result }) => result)).toEqual(
      ["Beta", "Epsilon", "Alpha", "Gamma", "Zeta"].map(value => ({ status: "value", value })));
    await workbook.undo("before-conditional-sort");

    await workbook.commit(prepare(workbook, { name: "setWorksheetFilter", target: table, params: {
      columns: [{ column: "A", rule: { kind: "color", source: "fill", color: red } }]
    } }).id);
    expect(workbook.filteredRows(sheetId)).toEqual([1, 3, 5]);
    const changed = parseWorkbookRange(sheetId, "A3");
    await workbook.commit(prepare(workbook, { name: "setCells", target: changed, params: { value: 60 } }).id);
    expect(workbook.readDataColor({ sheetId, row: 2, column: 0 }, "fill")).toBe(blue);
    expect(workbook.filteredRows(sheetId)).toEqual([1, 3, 5]);
    await workbook.commit(prepare(workbook, { name: "reapplyWorksheetFilter", target: table, params: {} }).id);
    expect(workbook.filteredRows(sheetId)).toEqual([1, 2, 3, 5]);
    await workbook.undo("before-conditional-reapply");
    expect(workbook.filteredRows(sheetId)).toEqual([1, 3, 5]);
  } finally { await workbook.close(); }
});

it("reads direct paint while a stopping formula cannot affect that color channel", async () => {
  const [sheet] = seed.sheets;
  const address = { sheetId: "orders", row: 1, column: 0 };
  const workbook = await openWorkbook({ ...seed, sheets: [{ ...sheet!,
    formats: [{ row: 1, column: 0, format: { background: "#EECC66" } }],
    conditionalFormats: [
      { id: "stop", ranges: [target], predicate: { kind: "formula", formula: "=A2=\"Box\"" }, style: { bold: true }, stopIfTrue: true },
      { id: "ink", ranges: [target], predicate: { kind: "duplicate" }, style: { color: "#448866" }, stopIfTrue: false }
    ]
  }] });
  try {
    expect(workbook.readDataColor(address, "fill")).toBe("#EECC66");
    expect(() => workbook.readDataColor(address, "font")).toThrow(/calculate the current conditional formula/iu);
  } finally { await workbook.close(); }
});

it("previews typed repeated values and publishes a reversible new worksheet with a native chart", async () => {
  const workbook = await openWorkbook(seed, { authorizeWrite: scopes => scopes.every(scope => scope.sheetId !== "orders") });
  try {
    const page = workbook.duplicateFrequencies(target, { limit: 2 });
    expect(page).toMatchObject({ groupCount: 4, repeatedCells: 8, comparedCells: 9, nextOffset: 2,
      groups: [{ value: "Box", count: 2 }, { value: "001", count: 2 }] });
    expect(workbook.duplicateFrequencies(target, { offset: 2 }).groups.map(({ value }) => value)).toEqual([1, true]);
    const proposed = prepare(workbook, { name: "createDuplicateFrequencyReport", target, params: { sheetId: reportId, labels: ["Key", "Count"] } });
    expect(proposed).toMatchObject({ baseRevision: 0, changedCells: 10, risk: "policy",
      worksheetChanges: [{ sheetId: reportId, after: { name: "Duplicate values" } }] });
    await workbook.commit(proposed.id);
    expect(workbook.readRange(parseWorkbookRange(reportId, "A1:B3")).cells.map(cell => cell.result)).toEqual(
      ["Key", "Count", "Box", 2, "001", 2].map(value => ({ status: "value", value }))
    );
    expect(workbook.charts()[0]?.binding.series[0]?.values).toEqual(parseWorkbookRange(reportId, "B2:B5"));
    expect(workbook.snapshot().sheets[0]?.cells).toEqual(seed.sheets[0]?.cells);
    await workbook.undo("undo-report");
    expect(workbook.worksheets()).toHaveLength(1);
    expect(workbook.charts()).toHaveLength(0);
    await workbook.redo("redo-report");
    expect(workbook.worksheets()[1]?.id).toBe(reportId);
    expect(workbook.charts()).toHaveLength(1);
  } finally { await workbook.close(); }
});

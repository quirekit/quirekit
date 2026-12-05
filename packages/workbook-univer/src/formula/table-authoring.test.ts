import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../calculation";

const seed: WorkbookSnapshot = { version: 1, id: "ledger", name: "Ledger", revision: 0, sheets: [
  { id: "orders", name: "Data", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "Product" } },
    { row: 0, column: 1, input: { kind: "value", value: "Amount" } },
    { row: 1, column: 1, input: { kind: "value", value: 100 } },
    { row: 2, column: 1, input: { kind: "value", value: 50 } },
    { row: 3, column: 1, input: { kind: "value", value: 25 } }
  ] },
  { id: "report", name: "Report", cells: [] }
] };

it("extends a native table through a contiguous paste and keeps its binding, filter and history", async () => {
  const first = parseWorkbookRange("orders", "A1:B4");
  const expanded = parseWorkbookRange("orders", "A1:B7");
  const id = "revenue", formula = "=SUM(Revenue[Amount])";
  const report = { sheetId: "report", row: 0, column: 0 };
  const book = await openWorkbook({ ...seed, sheets: [seed.sheets[0]!, { ...seed.sheets[1]!, cells: [
    { row: 0, column: 0, input: { kind: "formula", formula } }
  ] }], structuredTables: [{ id, name: "Revenue", range: first, columns: ["Product", "Amount"],
    header: true, totals: false, showFilter: true,
    filter: { range: first, columns: [{ column: 1, rule: { kind: "values", values: ["100"], blanks: false } }], hiddenRows: [2, 3] }
  }] }, { calculation: openUniverWorkbookCalculation });
  const cells = [
    [{ kind: "value", value: "Delta" }, { kind: "value", value: 30 }, { kind: "value", value: "Outside" }],
    [null, null, null],
    [{ kind: "value", value: "Epsilon" }, { kind: "value", value: 40 }, null]
  ];
  try {
    const pending = book.prepare({ operationId: "append-rows", baseRevision: 0, commands: [{
      name: "pasteCells", target: parseWorkbookRange("orders", "A5:C7"), params: { cells, expandTable: true }
    }] });
    expect(pending.structuredTableChanges).toMatchObject([{ id, before: { range: first }, after: { range: expanded } }]);
    expect(book.readCell(report).result).toMatchObject({ value: 175 });
    await book.commit(pending.id);
    expect(book.snapshot().structuredTables![0]).toMatchObject({ id, range: expanded, filter: { range: expanded, hiddenRows: [2, 3] } });
    expect(book.readCell(report)).toMatchObject({ input: { formula }, result: { value: 245 } });
    expect(book.readCell({ sheetId: "orders", row: 4, column: 2 }).result).toMatchObject({ value: "Outside" });
    await book.undo("undo-appended-rows");
    expect(book.snapshot().structuredTables![0]).toMatchObject({ id, range: first });
    expect(book.readCell({ sheetId: "orders", row: 4, column: 1 }).input).toBeNull();
    expect(book.readCell(report).result).toMatchObject({ value: 175 });
    await book.redo("redo-appended-rows");
    expect(book.readCell(report).result).toMatchObject({ value: 245 });
  } finally { await book.close(); }
});

it("keeps explicit targets and preserves ordinary entry when table expansion is outside the grant", async () => {
  let fullGrant = false;
  const first = parseWorkbookRange("orders", "A1:B4");
  const book = await openWorkbook({ ...seed, structuredTables: [{ id: "revenue", name: "Revenue", range: first,
    columns: ["Product", "Amount"], header: true, totals: false, showFilter: true }] }, {
    calculation: openUniverWorkbookCalculation, authorizeWrite: ranges => fullGrant || ranges.every(range => range.startRow >= 4)
  });
  /** @param operationId - Recorded edit identity. @param commands - Commands in a single edit. @returns Pending edit. */
  const prepare = (operationId: string, ...commands: WorkbookCommandCall[]) => book.prepare({ operationId, baseRevision: book.revision, commands });
  const address = { sheetId: "orders", row: 4, column: 1 };
  const adjacent = { name: "setCells", target: parseWorkbookRange("orders", "B5"), params: { value: 30, expandTable: true } };
  try {
    await book.commit(prepare("restricted-input", adjacent).id);
    expect(book.readCell(address).result).toMatchObject({ value: 30 });
    expect(book.snapshot().structuredTables![0]!.range).toEqual(first);
    fullGrant = true;
    const candidate = prepare("expanded-before-revocation", { ...adjacent, params: { ...adjacent.params, value: 35 } });
    fullGrant = false;
    await expect(book.commit(candidate.id)).rejects.toThrow(/write permission/iu);
    expect(book.readCell(address).result).toMatchObject({ value: 30 });
    fullGrant = true;
    await book.commit(prepare("outside-with-gap", { ...adjacent, target: parseWorkbookRange("orders", "B6") }).id);
    await book.commit(prepare("fixed-range-input", { ...adjacent, params: { value: 35 } }).id);
    expect(book.snapshot().structuredTables![0]!.range).toEqual(first);
    await book.commit(prepare("only-consecutive-written-rows", { name: "pasteCells", target: parseWorkbookRange("orders", "B5:B7"),
      params: { cells: [[{ kind: "value", value: 45 }], [{ kind: "value", value: 50 }]], rowOffsets: [0, 2], expandTable: true } }).id);
    expect(book.snapshot().structuredTables![0]!.range).toEqual(parseWorkbookRange("orders", "A1:B5"));
    expect(book.readCell({ ...address, row: 6 }).result).toMatchObject({ value: 50 });
  } finally { await book.close(); }
});

it("opens and closes only the table's totals strip, recalculating filters and other sheets", async () => {
  const target = parseWorkbookRange("orders", "A1:B4");
  const id = "revenue";
  const original: WorkbookSnapshot = { ...seed, structuredTables: [
    { id, name: "Revenue", range: target, columns: ["Product", "Amount"], header: true, totals: false, showFilter: true }
  ], sheets: [{ ...seed.sheets[0]!, cells: [...seed.sheets[0]!.cells,
    { row: 4, column: 1, input: { kind: "value", value: 99 } },
    { row: 4, column: 2, input: { kind: "value", value: "Beside" } }
  ] }, { ...seed.sheets[1]!, cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=SUM(Revenue[Amount])+Data!B5" } },
    { row: 1, column: 0, input: { kind: "formula", formula: "=Revenue[[#Totals],[Amount]]" } }
  ] }] };
  let allow = true;
  const book = await openWorkbook(original, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: ranges => allow || ranges.every(range => range.sheetId !== "report") });
  /** @param key - Test operation ID. @param commands - Workbook edits. @returns Shared transaction receipt. */
  const apply = (key: string, ...commands: WorkbookCommandCall[]) => book.commit(book.prepare({
    operationId: key, baseRevision: book.revision, commands
  }).id);
  /** @param visible - Whether to show its total. @returns Whole-row native table command target. */
  const toggle = (visible: boolean): WorkbookCommandCall => ({ name: "setStructuredTableTotals", target, params: { id, visible } });
  const show = { ...toggle(true), params: { id, visible: true, columns: [{ column: "B", aggregation: "sum" }] } };
  const total = { sheetId: "orders", row: 4, column: 1 };
  const cross = { sheetId: "report", row: 1, column: 0 };
  try {
    allow = false;
    expect(() => book.prepare({ operationId: "blocked", baseRevision: 0, commands: [show] })).toThrow(/permission/u);
    allow = true;
    await apply("show", show);
    expect(book.readCell(total)).toMatchObject({ input: { formula: "=SUBTOTAL(109,[Amount])" }, result: { value: 175 } });
    expect(book.readCell({ ...total, row: 5 }).result).toMatchObject({ value: 99 });
    expect(book.readCell({ ...total, column: 2 }).result).toMatchObject({ value: "Beside" });
    expect(book.readCell({ ...cross, row: 0 })).toMatchObject({ input: { formula: "=SUM(Revenue[Amount])+Data!B6" }, result: { value: 274 } });
    expect(book.readCell(cross).result).toMatchObject({ value: 175 });
    await apply("filter", { name: "setStructuredTableFilter", target, params: { id, columns: [
      { column: "B", rule: { kind: "custom", join: "all", conditions: [{ operator: "gt", value: "30" }] } }
    ] } });
    expect(book.readCell(total).result).toMatchObject({ value: 150 });
    await apply("hide", toggle(false));
    expect(book.readCell(total).result).toMatchObject({ value: 99 });
    expect(book.readCell({ ...cross, row: 0 }).input).toMatchObject({ formula: "=SUM(Revenue[Amount])+Data!B5" });
    expect(book.readCell(cross).result).toMatchObject({ code: "#REF!" });
    expect(book.snapshot().structuredTables?.[0]?.hiddenTotals).toEqual([{ column: 1, input: { kind: "aggregate", aggregation: "sum" } }]);
    await book.undo("undo-hide");
    expect(book.readCell(total).result).toMatchObject({ value: 150 });
    await book.redo("redo-hide");
    await apply("show-again", toggle(true));
    expect(book.readCell(cross)).toMatchObject({ input: { formula: "=Revenue[[#Totals],[Amount]]" }, result: { value: 150 } });
  } finally { await book.close(); }
});

it("creates a named table and expands and renames it with its calculations in one journal", async () => {
  let permitReport = true;
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: scopes => permitReport || scopes.every(({ sheetId }) => sheetId !== "report") });
  const first = parseWorkbookRange("orders", "A1:C3");
  const expanded = parseWorkbookRange("orders", "A1:C4");
  const address = { sheetId: "report", row: 0, column: 0 };
  try {
    await book.commit(book.prepare({ operationId: "create", baseRevision: 0, commands: [
      { name: "setStructuredTable", target: first, params: { name: "Orders" } },
      { name: "setCells", target: parseWorkbookRange("report", "A1"), params: { formula: "=SUM(Orders[Amount])" } }
    ] }).id);
    const table = book.snapshot().structuredTables?.[0];
    expect(table).toMatchObject({ name: "Orders", range: first, columns: ["Product", "Amount", "Column3"] });
    expect(book.readCell(address).result).toEqual({ status: "value", value: 150 });
    expect(book.readFormat({ sheetId: "orders", row: 0, column: 0 })).toMatchObject({ bold: true, background: "#4F81BD" });
    const rename = { name: "setStructuredTable", target: expanded, params: { id: table!.id, name: "Sales" } };
    permitReport = false;
    expect(() => book.prepare({ operationId: "denied", baseRevision: book.revision, commands: [rename] })).toThrow();
    permitReport = true;
    const revoked = book.prepare({ operationId: "revoked", baseRevision: book.revision, commands: [rename] });
    permitReport = false;
    await expect(book.commit(revoked.id)).rejects.toThrow(/write permission/iu);
    expect(book.readCell(address)).toMatchObject({ input: { formula: "=SUM(Orders[Amount])" }, result: { value: 150 } });
    permitReport = true;
    await book.commit(book.prepare({ operationId: "expand", baseRevision: book.revision, commands: [rename] }).id);
    expect(book.readCell(address)).toMatchObject({ input: { formula: "=SUM(Sales[Amount])" }, result: { value: 175 } });
    expect(book.snapshot().structuredTables?.[0]).toMatchObject({ id: table!.id, name: "Sales", range: expanded });
    expect(() => book.prepare({ operationId: "drop-referenced-column", baseRevision: book.revision, commands: [
      { name: "setStructuredTable", target: parseWorkbookRange("orders", "A1:A4"), params: { id: table!.id } }
    ] })).toThrow(/待移除列/u);
    await book.undo("undo-expand");
    expect(book.readCell(address)).toMatchObject({ input: { formula: "=SUM(Orders[Amount])" }, result: { value: 150 } });
    await book.undo("undo-create");
    expect(book.snapshot().structuredTables ?? []).toEqual([]);
    expect(book.readCell({ sheetId: "orders", row: 0, column: 2 }).input).toBeNull();
    await book.redo("redo-create");
    expect(book.readCell(address).result).toEqual({ status: "value", value: 150 });
  } finally { await book.close(); }
});

it("renames table headings by position and keeps existing structured references bound across sheets", async () => {
  let permitReport = true;
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: scopes => permitReport || scopes.every(({ sheetId }) => sheetId !== "report") });
  const range = parseWorkbookRange("orders", "A1:C4");
  /** @param operationId - Test operation identity. @param commands - Atomic workbook edits. @returns Prepared candidate. */
  const prepare = (operationId: string, ...commands: WorkbookCommandCall[]) =>
    book.prepare({ operationId, baseRevision: book.revision, commands });
  /** @param operationId - Test operation identity. @param commands - Atomic workbook edits. @returns Commit receipt. */
  const apply = (operationId: string, ...commands: WorkbookCommandCall[]) => book.commit(prepare(operationId, ...commands).id);
  /** @param row - Summary position. @returns Report formula and its computed result. */
  const report = (row: number) => book.readCell({ sheetId: "report", row, column: 0 });
  const rename = { name: "setCells", target: parseWorkbookRange("orders", "B1"), params: { value: "Net [USD]" } };
  try {
    await apply("table",
      { name: "setStructuredTable", target: range, params: { name: "Orders" } },
      { name: "setCells", target: parseWorkbookRange("orders", "C2"), params: { formula: "=[@Amount]*2" } },
      { name: "setCells", target: parseWorkbookRange("report", "A1:A3"), params: { cells: [
        [{ kind: "formula", formula: "=SUM(Orders[amount])" }],
        [{ kind: "formula", formula: "=SUM(Orders[ [#Data], [Amount] : [Column3] ])" }],
        [{ kind: "formula", formula: '="Orders[Amount]"' }]
      ] } });
    const id = book.snapshot().structuredTables![0]!.id;
    permitReport = false;
    expect(() => prepare("denied", rename)).toThrow(/write permission/iu);
    permitReport = true;
    const pending = prepare("before-revocation", rename);
    permitReport = false;
    await expect(book.commit(pending.id)).rejects.toThrow(/write permission/iu);
    expect(report(0)).toMatchObject({ input: { formula: "=SUM(Orders[amount])" }, result: { value: 175 } });

    permitReport = true;
    const candidate = prepare("rename", rename);
    expect(candidate.structuredTableChanges).toMatchObject([{ id, after: { columns: ["Product", "Net [USD]", "Column3"] } }]);
    await book.commit(candidate.id);
    expect(report(0)).toMatchObject({ input: { formula: "=SUM(Orders[[Net '[USD']]])" }, result: { value: 175 } });
    expect(report(1)).toMatchObject({ input: { formula: "=SUM(Orders[ [#Data], [Net '[USD']] : [Column3] ])" }, result: { value: 375 } });
    expect(report(2)).toMatchObject({ input: { formula: '="Orders[Amount]"' }, result: { value: "Orders[Amount]" } });
    expect(book.readCell({ sheetId: "orders", row: 1, column: 2 })).toMatchObject({
      input: { formula: "=[@[Net '[USD']]]*2" }, result: { value: 200 }
    });
    await book.undo("undo-rename");
    expect(report(0)).toMatchObject({ input: { formula: "=SUM(Orders[amount])" }, result: { value: 175 } });
    await book.redo("redo-rename");
    expect(report(0).result).toEqual({ status: "value", value: 175 });

    const headings = parseWorkbookRange("orders", "A1:B1");
    const swap = { name: "pasteCells", target: headings, params: { cells: [[
      { kind: "value", value: "Net [USD]" }, { kind: "value", value: "Product" }
    ]] } };
    await apply("swap", swap);
    expect(report(0)).toMatchObject({ input: { formula: "=SUM(Orders[[Product]])" }, result: { value: 175 } });
    expect(book.snapshot().structuredTables?.[0]).toMatchObject({ id, columns: ["Net [USD]", "Product", "Column3"] });
    expect(() => prepare("duplicate", { ...rename, params: { value: "net [usd]" } })).toThrow(/互不重复/u);
    expect(() => prepare("formula-title", { ...rename, params: { formula: "=1+2" } })).toThrow(/表头/u);
    await apply("clear-heading", { name: "clearCells", target: rename.target, params: {} });
    expect(report(0)).toMatchObject({ input: { formula: "=SUM(Orders[[Column2]])" }, result: { value: 175 } });
    await apply("new-heading-and-formula",
      { name: "setCells", target: parseWorkbookRange("orders", "B1:C2"), params: { cells: [
        [{ kind: "value", value: 2026 }, { kind: "value", value: "Doubled" }],
        [{ kind: "value", value: 100 }, { kind: "formula", formula: "=[@2026]*3" }]
      ] } });
    expect(book.readCell({ sheetId: "orders", row: 0, column: 1 }).input).toEqual({ kind: "value", value: "2026" });
    expect(report(0)).toMatchObject({ input: { formula: "=SUM(Orders[[2026]])" }, result: { value: 175 } });
    expect(book.readCell({ sheetId: "orders", row: 1, column: 2 })).toMatchObject({
      input: { formula: "=[@2026]*3" }, result: { value: 300 }
    });
    await apply("replace-heading", { name: "replaceMatchingCells", target: rename.target, params: { query: "2026", replacement: "FY26", wholeCell: true } });
    expect(report(0)).toMatchObject({ input: { formula: "=SUM(Orders[[FY26]])" }, result: { value: 175 } });
  } finally { await book.close(); }
});

it("combines native table filters and preserves manual row visibility in both subtotal modes", async () => {
  let permitRows = true;
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: scopes => permitRows || scopes.every(scope => scope.endColumn < 5) });
  const orders = parseWorkbookRange("orders", "A1:B4");
  const flags = parseWorkbookRange("orders", "D1:D4");
  /** @param operationId - Test operation identity. @param commands - One atomic batch. @returns Published receipt. */
  const apply = (operationId: string, ...commands: WorkbookCommandCall[]) =>
    book.commit(book.prepare({ operationId, baseRevision: book.revision, commands }).id);
  /** @returns Totals including and excluding independently hidden rows. */
  const totals = () => [0, 1].map(row => book.readCell({ sheetId: "report", row, column: 0 }).result);
  try {
    await apply("tables",
      { name: "setCells", target: flags, params: { cells: [["Flag"], [1], [2], [2]].map(([value]) => [{ kind: "value", value }]) } },
      { name: "setStructuredTable", target: orders, params: { name: "Orders" } },
      { name: "setStructuredTable", target: flags, params: { name: "Flags" } },
      { name: "setCells", target: parseWorkbookRange("report", "A1:A2"), params: { cells: [
        [{ kind: "formula", formula: "=SUBTOTAL(9,Orders[Amount])" }],
        [{ kind: "formula", formula: "=SUBTOTAL(109,Orders[Amount])" }]
      ] } },
      { name: "setWorksheetDimension", target: parseWorkbookRange("orders", "A2"), params: { axis: "row", hidden: true } });
    const [first, second] = book.snapshot().structuredTables!;
    const orderFilter = { name: "setStructuredTableFilter", target: orders, params: { id: first!.id, columns: [
      { column: "B", rule: { kind: "custom", join: "all", conditions: [{ operator: "gt", value: "30" }] } }
    ] } };
    expect(totals()).toMatchObject([{ value: 175 }, { value: 75 }]);
    permitRows = false;
    expect(() => book.prepare({ operationId: "denied", baseRevision: book.revision, commands: [orderFilter] })).toThrow(/permission/iu);
    permitRows = true;
    await apply("first-filter", orderFilter);
    expect(totals()).toMatchObject([{ value: 150 }, { value: 50 }]);
    await apply("second-filter", { name: "setStructuredTableFilter", target: flags, params: { id: second!.id, columns: [
      { column: "D", rule: { kind: "values", values: ["1"], blanks: false } }
    ] } });
    expect(book.filteredRows("orders")).toEqual([2, 3]);
    expect(book.isCellHidden({ sheetId: "orders", row: 3, column: 8 })).toBe(true);
    expect(totals()).toMatchObject([{ value: 100 }, { value: 0 }]);
    const masks = book.snapshot().structuredTables?.map(table => table.filter);
    await apply("rename-filtered-column", { name: "setCells", target: parseWorkbookRange("orders", "B1"), params: { value: "Collected" } });
    expect(book.snapshot().structuredTables?.map(table => table.filter)).toEqual(masks);
    expect(book.filteredRows("orders")).toEqual([2, 3]);
    expect(totals()).toMatchObject([{ value: 100 }, { value: 0 }]);
    await apply("clear-first", { name: "clearStructuredTableFilter", target: orders, params: { id: first!.id } });
    expect(book.filteredRows("orders")).toEqual([2, 3]);
    await apply("hide-second-buttons", { name: "setStructuredTable", target: flags, params: { id: second!.id, showFilter: false } });
    expect(totals()).toMatchObject([{ value: 175 }, { value: 75 }]);
    await book.undo("undo-hide-second");
    expect(book.filteredRows("orders")).toEqual([2, 3]);
    await book.redo("redo-hide-second");
    expect(totals()).toMatchObject([{ value: 175 }, { value: 75 }]);
  } finally { await book.close(); }
}, 20_000);

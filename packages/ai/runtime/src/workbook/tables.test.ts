import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookAppearance, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { createQuireAiWorkbookSdk } from "./index";

const range = parseWorkbookRange("orders", "A1:B3");
const source: WorkbookSnapshot = { id: "orders", name: "订单", version: 1, revision: 0, sheets: [
  { id: "orders", name: "订单", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "订单号" } },
    { row: 0, column: 1, input: { kind: "value", value: "金额" } },
    { row: 1, column: 1, input: { kind: "value", value: 120 } },
    { row: 2, column: 1, input: { kind: "value", value: 50 } }
  ] },
  { id: "report", name: "汇总", cells: [] }
] };
const appearance: WorkbookAppearance = { styles: [], sheets: new Map([["orders", {
  rows: new Map(), columns: [], merges: [], showGridlines: true, cellStyles: {},
  tables: [{ name: "Sales", range, columns: ["订单号", "金额"], header: true, totals: false, elements: {} }]
}]]) };

it("reviews a table append together with the row input and rebinds its cross-sheet references", async () => {
  const id = "orders-table", formula = "=SUM(OrdersTable[实收])", calculatedFormula = "=[@金额]*2";
  const report = { sheetId: "report", row: 0, column: 0 };
  const firstNewRow = { sheetId: "orders", row: 3, column: 1 };
  const calculated = { ...firstNewRow, column: 2 };
  const tableRange = parseWorkbookRange("orders", "A1:C3");
  const workbook = await openWorkbook({ ...source, structuredTables: [{ id, name: "OrdersTable", range: tableRange,
    columns: ["订单号", "金额", "实收"], header: true, totals: false, showFilter: true,
    calculatedColumns: [{ column: 2, formula: calculatedFormula }] }], sheets: [{ ...source.sheets[0]!, cells: [
      ...source.sheets[0]!.cells, { row: 0, column: 2, input: { kind: "value", value: "实收" } },
      { row: 1, column: 2, input: { kind: "formula", formula: calculatedFormula } },
      { row: 2, column: 2, input: { kind: "formula", formula: calculatedFormula } }
    ] }, {
      ...source.sheets[1]!, cells: [{ row: 0, column: 0, input: { kind: "formula", formula } }]
    }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const previews: string[] = [];
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(workbook.structuredTableAt(firstNewRow)).toBeUndefined();
    expect(workbook.readCell(firstNewRow).input).toBeNull();
    expect(workbook.readCell(calculated).input).toBeNull();
    previews.push(event.preview.candidateText);
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "append-table-help", input: { names: ["setCells"] } });
    expect(JSON.stringify(help.value)).toContain('"expandTable"');
    const table = await sdk.invoke({ toolName: "document_read", operationId: "read-calculated-column",
      input: { structuredTables: { name: "OrdersTable", offset: 2 } } });
    expect(table.value).toMatchObject({ columns: [{ column: "C", calculatedFormula }] });
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "append-order", input: { operations: [
      { op: "setCells", target: { sheetId: "orders", range: "A4:B4" }, params: { expandTable: true,
        cells: [[{ kind: "value", value: "0010" }, { kind: "value", value: 35 }]] } }
    ] } })).resolves.toMatchObject({ value: { status: "committed", receipt: { structuredTableChanges: [{ id, after: { range: "A1:C4" } }] } } });
    expect(previews).toEqual([expect.stringContaining("Update structured table OrdersTable at A1:C3 to OrdersTable in 订单!A1:C4")]);
    expect(previews[0]).toContain("C4");
    expect(workbook.readCell(calculated)).toMatchObject({ input: { formula: calculatedFormula }, result: { value: 70 } });
    expect(workbook.readCell(report)).toMatchObject({ input: { formula }, result: { value: 410 } });
    await workbook.undo("undo-appended-order");
    expect(workbook.structuredTableAt(firstNewRow)).toBeUndefined();
    expect(workbook.readCell(calculated).input).toBeNull();
    expect(workbook.readCell(report).result).toMatchObject({ value: 340 });
  } finally {
    stop();
    sdk.destroy();
    await workbook.close();
  }
});

it("surfaces a calculated column permission request even when only its declaration changes", async () => {
  const id = "orders-table", formula = "=A2*2";
  const workbook = await openWorkbook({ ...source, structuredTables: [{ id, name: "OrdersTable", range,
    columns: ["订单号", "金额"], header: true, totals: false, showFilter: true }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const reviews: string[] = [];
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(workbook.directory().structuredTables?.[0]?.calculatedColumns).toBeUndefined();
    reviews.push(event.preview.candidateText);
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "new-calculated-template", input: { operations: [
      { op: "setStructuredTableCalculatedColumns", target: { sheetId: "orders", range: "A1" }, params: { id, columns: [{ column: "B", formula }] } }
    ] } })).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 0, structuredTableChanges: [
      { id, calculatedColumnChanges: [{ column: "B", before: null, after: formula }] }
    ] } } });
    expect(reviews).toEqual([expect.stringContaining('Set the calculated formula for OrdersTable column B to "=A2*2".')]);
    expect(workbook.readCell({ sheetId: "orders", row: 1, column: 1 }).input).toEqual({ kind: "value", value: 120 });
    const result = await sdk.invoke({ toolName: "document_read", operationId: "read-new-calculated-template",
      input: { structuredTables: { name: "OrdersTable", offset: 1 } } });
    expect(result.value).toMatchObject({ data: "A2:B3", columns: [{ column: "B", calculatedFormula: formula }] });
  } finally { stop(); sdk.destroy(); await workbook.close(); }
});

it("reviews conversion into ordinary cells without publishing the table removal before approval", async () => {
  const id = "orders-table";
  const address = { sheetId: "report", row: 0, column: 0 };
  const workbook = await openWorkbook({ ...source, structuredTables: [{ id, name: "OrdersTable", range,
    columns: ["订单号", "金额"], header: true, totals: false, showFilter: true }], sheets: [source.sheets[0]!, {
      ...source.sheets[1]!, cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=SUM(OrdersTable[金额])" } }]
    }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const reviews: string[] = [];
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(workbook.structuredTableAt({ sheetId: "orders", row: 0, column: 0 })?.name).toBe("OrdersTable");
    expect(workbook.readCell(address).input).toMatchObject({ formula: "=SUM(OrdersTable[金额])" });
    reviews.push(event.preview.candidateText);
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "convert-table", input: { operations: [
      { op: "convertStructuredTableToRange", target: { sheetId: "orders", range: "B2" }, params: { id } }
    ] } })).resolves.toMatchObject({ value: { status: "committed", receipt: { structuredTableChanges: [{ id, after: null }] } } });
    expect(reviews).toEqual([expect.stringContaining("Convert structured table OrdersTable in 订单!A1:B3 to a regular range")]);
    await expect(sdk.invoke({ toolName: "document_read", operationId: "converted-table-directory", input: { structuredTables: {} } }))
      .resolves.toMatchObject({ value: { structuredTableCount: 0 } });
    expect(workbook.readCell(address)).toMatchObject({ input: { formula: "=SUM('订单'!$B$2:$B$3)" }, result: { value: 170 } });
    await workbook.undo("undo-conversion");
    expect(workbook.readCell(address).input).toMatchObject({ formula: "=SUM(OrdersTable[金额])" });
  } finally {
    stop();
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews the real totals row and its formula before publishing the described workbook command", async () => {
  const id = "orders-table";
  const workbook = await openWorkbook({ ...source, structuredTables: [{ id, name: "OrdersTable", range,
    columns: ["订单号", "金额"], header: true, totals: false, showFilter: true }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const total = { sheetId: "orders", row: 3, column: 1 };
  const previews: string[] = [];
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    previews.push(event.preview.candidateText);
    expect(workbook.readCell(total).input).toBeNull();
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    await expect(sdk.invoke({ toolName: "document_read", operationId: "read-table", input: { structuredTables: { name: "OrdersTable" } } }))
      .resolves.toMatchObject({ value: { id, header: true, totals: false, range: "A1:B3", columns: [{ column: "A" }, { column: "B", name: "金额" }] } });
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "add-table-totals", input: { operations: [
      { op: "setStructuredTableTotals", target: { sheetId: "orders", range: "A1:B3" }, params: { id, visible: true, columns: [{ column: "B", aggregation: "sum" }] } }
    ] } })).resolves.toMatchObject({ value: { status: "committed", receipt: { structuredTableChanges: [{ id, after: { totals: true, range: "A1:B4" } }] } } });
    expect(previews).toEqual([expect.stringContaining("Show the totals row.")]);
    expect(workbook.readCell(total)).toMatchObject({ input: { formula: "=SUBTOTAL(109,[金额])" }, result: { value: 170 } });
    await workbook.undo("undo-totals");
    expect(workbook.readCell(total).input).toBeNull();
  } finally {
    stop();
    sdk.destroy();
    await workbook.close();
  }
});

it("discovers exact table columns and applies a reviewed formula through the workbook command", async () => {
  const workbook = await openWorkbook(source, { appearance, calculation: openUniverWorkbookCalculation });
  let granted = true;
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval", authorizeRead: () => granted });
  const address = { sheetId: "report", row: 0, column: 0 };
  const formula = "=SUM(Sales[金额])";
  let approvals = 0;
  const unsubscribe = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(workbook.readCell(address).input).toBeNull();
    approvals++;
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    const table = await sdk.invoke({ toolName: "document_read", operationId: "tables", input: { structuredTables: {} } });
    expect(table.value).toMatchObject({ structuredTableCount: 1, structuredTables: [{ name: "Sales", sheetId: "orders", data: "A2:B3" }] });
    const columns = await sdk.invoke({ toolName: "document_read", operationId: "table-columns",
      input: { structuredTables: { name: "sales", offset: 1, limit: 1 } } });
    expect(columns.value).toMatchObject({ name: "Sales", columnCount: 2, columns: [{ name: "金额", column: "B" }], nextOffset: null });
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "write-table-summary", input: { operations: [
      { op: "setCells", target: { sheetId: "report", range: "A1" }, params: { formula } }
    ] } })).resolves.toMatchObject({ value: { status: "committed" } });
    expect(approvals).toBe(1);
    expect(workbook.readCell(address)).toMatchObject({ input: { kind: "formula", formula }, result: { value: 170 } });
    await workbook.undo("undo-table-sum");
    expect(workbook.readCell(address).input).toBeNull();
    granted = false;
    await expect(sdk.invoke({ toolName: "document_read", operationId: "denied-table-read", input: { structuredTables: {} } }))
      .rejects.toThrow(/access was denied/iu);
  } finally {
    unsubscribe();
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews a table creation with no changed inputs and exposes its identity for another command", async () => {
  const book = await openWorkbook(source, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  const previews: string[] = [];
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(book.snapshot().structuredTables).toBeUndefined();
    previews.push(event.preview.candidateText);
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "create-orders-table", input: { operations: [
      { op: "setStructuredTable", target: { sheetId: "orders", range: "A1:B3" }, params: { name: "Orders" } }
    ] } })).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 0, structuredTableChangeCount: 1 } } });
    expect(previews).toEqual([expect.stringContaining("Create structured table Orders in 订单!A1:B3")]);
    const id = book.snapshot().structuredTables?.[0]?.id;
    expect(id).toBeTruthy();
    await expect(sdk.invoke({ toolName: "document_read", operationId: "read-created-table", input: { structuredTables: {} } }))
      .resolves.toMatchObject({ value: { structuredTables: [{ id, name: "Orders", range: "A1:B3" }] } });
    await book.undo("undo-create-orders-table");
    expect(book.snapshot().structuredTables).toBeUndefined();
  } finally {
    stop();
    sdk.destroy();
    await book.close();
  }
});

it("discovers and reapplies one native table sort through the common reviewed command", async () => {
  const id = "orders-table";
  const body = parseWorkbookRange("orders", "A2:B3");
  const table = { id, name: "OrdersTable", range, columns: ["订单号", "金额"], header: true, totals: false, showFilter: true,
    sorts: { table: { range: body, keys: [{ column: "B", direction: "asc" }] }, filter: { range: body, keys: [{ column: "B", direction: "desc" }] } } } as const;
  const book = await openWorkbook({ ...source, structuredTables: [table] });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  const first = { sheetId: "orders", row: 1, column: 1 };
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(book.readCell(first).result).toMatchObject({ value: 120 });
    expect(event.preview.candidateText).toContain('Sort rows in "订单" A2:B3.');
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    await expect(sdk.invoke({ toolName: "document_read", operationId: "discover-table-sorts",
      input: { structuredTables: { name: "OrdersTable" } } })).resolves.toMatchObject({ value: { id, sorts: [
        { scope: "table", target: { sheetId: "orders", range: "A2:B3" }, keys: table.sorts.table.keys },
        { scope: "filter", target: { sheetId: "orders", range: "A2:B3" }, keys: table.sorts.filter.keys }
      ] } });
    const operations = [{ op: "reapplyStructuredTableSort", target: { sheetId: "orders", range: "A2:B3" }, params: { tableId: id, scope: "table" } }];
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "reapply-table-sort", input: { operations } })).resolves.toMatchObject({ value: { status: "committed" } });
    expect(book.readCell(first).result).toMatchObject({ value: 50 });
    expect(book.snapshot().structuredTables?.[0]?.sorts).toEqual(table.sorts);
    await book.undo("undo-table-sort");
    expect(book.readCell(first).result).toMatchObject({ value: 120 });
  } finally {
    stop();
    sdk.destroy();
    await book.close();
  }
});

it("reviews a column rename with the rewritten report formula in the same edit", async () => {
  const id = "orders-table";
  const book = await openWorkbook({ ...source, structuredTables: [
    { id, name: "OrdersTable", range, columns: ["订单号", "金额"], header: true, totals: false, showFilter: true }
  ] }, { calculation: openUniverWorkbookCalculation });
  const report = { sheetId: "report", row: 0, column: 0 };
  await book.commit(book.prepare({ operationId: "prepare-summary", baseRevision: 0, commands: [
    { name: "setCells", target: parseWorkbookRange("report", "A1"), params: { formula: "=SUM(OrdersTable[金额])" } }
  ] }).id);
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  let reviews = 0;
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(event.preview.candidateText).toContain('Rename column B from "金额" to "实收".');
    expect(book.readCell(report).input).toMatchObject({ formula: "=SUM(OrdersTable[金额])" });
    reviews++;
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "rename-heading", input: { operations: [
      { op: "setCells", target: { sheetId: "orders", range: "B1" }, params: { value: "实收" } }
    ] } })).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 2, structuredTableChanges: [
      { id, renamedColumnCount: 1, renamedColumns: [{ column: "B", before: "金额", after: "实收" }] }
    ] } } });
    expect(reviews).toBe(1);
    expect(book.readCell(report)).toMatchObject({ input: { formula: "=SUM(OrdersTable[实收])" }, result: { value: 170 } });
    await expect(sdk.invoke({ toolName: "document_read", operationId: "read-heading",
      input: { structuredTables: { name: "OrdersTable", offset: 1 } } })).resolves.toMatchObject({
      value: { columns: [{ name: "实收", column: "B" }] }
    });
    await book.undo("undo-heading");
    expect(book.readCell(report)).toMatchObject({ input: { formula: "=SUM(OrdersTable[金额])" }, result: { value: 170 } });
  } finally {
    stop();
    sdk.destroy();
    await book.close();
  }
});

it("discovers a native filter range and reviews an edit that only changes table criteria and visibility", async () => {
  const id = "orders-table";
  const book = await openWorkbook({ ...source, structuredTables: [
    { id, name: "OrdersTable", range, columns: ["订单号", "金额"], header: true, totals: false, showFilter: true }
  ] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  let reviews = 0;
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(event.preview.candidateText).toContain("hiding 1 worksheet row");
    expect(book.filteredRows("orders")).toEqual([]);
    reviews++;
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    const query = { toolName: "document_read", operationId: "discover-table-filter", input: { structuredTables: { name: "OrdersTable" } } };
    await expect(sdk.invoke(query)).resolves.toMatchObject({ value: { id, filterRange: "A1:B3", filteredColumns: 0 } });
    const rule = { kind: "custom", join: "all", conditions: [{ operator: "gt", value: "100" }] };
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "apply-table-filter", input: { operations: [
      { op: "setStructuredTableFilter", target: { sheetId: "orders", range: "A1:B3" }, params: { id, columns: [{ column: "B", rule }] } }
    ] } })).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 0, structuredTableChanges: [
      { id, after: { filterRange: "A1:B3", filteredColumns: 1, hiddenRows: 1 } }
    ] } } });
    expect(reviews).toBe(1);
    expect(book.filteredRows("orders")).toEqual([2]);
    await expect(sdk.invoke({ ...query, operationId: "read-table-filter" })).resolves.toMatchObject({ value: { columns: [
      { column: "A" }, { column: "B", filter: rule }
    ] } });
    await book.undo("undo-table-filter");
    expect(book.filteredRows("orders")).toEqual([]);
    expect(book.snapshot().sheets[0]?.cells).toEqual(source.sheets[0]?.cells);
  } finally {
    stop();
    sdk.destroy();
    await book.close();
  }
});

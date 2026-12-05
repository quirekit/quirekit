import { openWorkbook, parseWorkbookRange, prepareWorkbookEdit, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { expect, it } from "vitest";
import type { QuireDocumentPreview, QuireDocumentSdk } from "../document-sdk/types";
import { createQuireAiWorkbookSdk } from "./index";

/** @param sdk - Live SDK. @returns Next pending edit review. */
function nextPreview(sdk: QuireDocumentSdk): Promise<QuireDocumentPreview> {
  return new Promise(resolve => {
    const stop = sdk.subscribe(event => {
      if (event.type !== "preview") return;
      stop();
      resolve(event.preview);
    });
  });
}

it("previews typed table groups, reviews exact output and preserves source-linked values after another edit", async () => {
  const seed: WorkbookSnapshot = { id: "assembly-ai", name: "Orders", version: 1, revision: 0, sheets: [
    { id: "orders", name: "O'Brien", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Region" } },
      { row: 0, column: 1, input: { kind: "value", value: "Orders" } },
      { row: 0, column: 2, input: { kind: "value", value: "Total" } },
      { row: 1, column: 0, input: { kind: "value", value: "North" } },
      { row: 1, column: 1, input: { kind: "value", value: 4 } },
      { row: 1, column: 2, input: { kind: "formula", formula: "=B2*2" } },
      { row: 1, column: 3, input: { kind: "formula", formula: "=1/0" } },
      { row: 2, column: 0, input: { kind: "value", value: "South" } },
      { row: 2, column: 1, input: { kind: "value", value: false } }
    ] }
  ] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook);
  const target = { sheetId: "orders", range: "A1:D3" };
  const options = { column: "A", contents: "links" as const };
  const input = { operations: [{ op: "splitTable", target, params: options }] };
  try {
    const help = await sdk.invoke({ operationId: "assembly-help", toolName: "document_help",
      input: { names: ["previewTableAssembly", "splitTable", "mergeTables"] } });
    expect(help.value).toMatchObject({ entries: [{ effect: "read" }, { effect: "write", risk: "policy" }, { effect: "write" }] });
    const read = await sdk.invoke({ operationId: "assembly-preview", toolName: "document_read", input: {
      query: { op: "previewTableAssembly", target, params: { action: { kind: "splitTable", options }, limit: 1 } }
    } });
    expect(read.value).toMatchObject({ revision: 0, outputCount: 2, nextOffset: 1, dataRows: 2, errorValues: 0,
      outputs: [{ name: "North", group: { status: "value", value: "North" } }] });
    const copies = workbook.tableAssemblyCopies(parseWorkbookRange(target.sheetId, target.range), { kind: "splitTable", options });
    expect(copies[0]?.sheets[0]?.cells).toContainEqual({ row: 1, column: 3, input: { kind: "value", value: "#DIV/0!" } });

    const declined = nextPreview(sdk);
    const first = sdk.invoke({ operationId: "assembly-decline", toolName: "document_edit", input });
    const review = await declined;
    expect(review.candidateText).toContain('Split 2 data rows into "North" A1:D2, "South" A1:D2.');
    expect(sdk.decidePreview(review.id, "rejected")).toBe(true);
    expect((await first).value).toMatchObject({ status: "rejected" });
    expect(workbook.revision).toBe(0);

    const accepted = nextPreview(sdk);
    const second = sdk.invoke({ operationId: "assembly-approve", toolName: "document_edit", input });
    expect(sdk.decidePreview((await accepted).id, "approved")).toBe(true);
    expect((await second).value).toMatchObject({ status: "committed", receipt: { tableAssemblyCount: 1, tableAssemblyEffects: [
      { targets: [{ sheet: "North", range: "A1:D2" }, { sheet: "South", range: "A1:D2" }] }
    ] } });
    const north = workbook.worksheets().find(sheet => sheet.name === "North")!.id;
    const south = workbook.worksheets().find(sheet => sheet.name === "South")!.id;
    const total = { sheetId: north, row: 1, column: 2 };
    expect(workbook.readCell(total)).toMatchObject({ input: { kind: "formula", formula: '=IF(ISBLANK(\'O\'\'Brien\'!$C$2),"",\'O\'\'Brien\'!$C$2)' },
      result: { status: "value", value: 8 } });
    expect(workbook.readCell({ sheetId: south, row: 1, column: 1 }).result).toEqual({ status: "value", value: false });
    expect(workbook.readCell({ sheetId: south, row: 1, column: 2 }).result).toEqual({ status: "value", value: "" });
    const written = workbook.prepare({ operationId: "edit-linked-source", baseRevision: 1, commands: [
      { name: "setCells", target: parseWorkbookRange("orders", "B2"), params: { cells: [[{ kind: "value", value: 7 }]] } }
    ] });
    await workbook.commit(written.id);
    expect(workbook.readCell(total).result).toEqual({ status: "value", value: 14 });
    await workbook.undo("restore-link-source");
    expect(workbook.readCell(total).result).toEqual({ status: "value", value: 8 });
    await workbook.undo("undo-linked-assembly");
    expect(workbook.worksheets()).toHaveLength(1);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("previews the same detached selection and calculated cells used by standalone workbook export", async () => {
  const seed: WorkbookSnapshot = { id: "copy-ai", name: "Orders", version: 1, revision: 0, sheets: [{
    id: "orders", name: "Orders", cells: [
      { row: 2, column: 2, input: { kind: "value", value: "0007" } },
      { row: 2, column: 3, input: { kind: "formula", formula: "=SEQUENCE(1,2,4,4)" } },
      { row: 2, column: 5, input: { kind: "value", value: "Outside the selection" } }
    ]
  }] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook);
  const target = { sheetId: "orders", range: "C3:E3" };
  const action = { kind: "copyWorksheetTables", options: { sources: [target] } } as const;
  try {
    const read = await sdk.invoke({ operationId: "preview-selection-copy", toolName: "document_read", input: {
      query: { op: "previewTableAssembly", target, params: { action } }
    } });
    const values = ["0007", 4, 8];
    expect(read.value).toMatchObject({ revision: 0, kind: action.kind, sources: [{ range: "C3:E3" }],
      outputCount: 1, outputs: [{ name: "Orders", sample: [values.map(value => ({ status: "value", value }))] }] });
    const [copy] = workbook.tableAssemblyCopies(parseWorkbookRange(target.sheetId, target.range), action);
    expect(copy?.sheets[0]?.cells.map(({ input }) => input)).toEqual(values.map(value => ({ kind: "value", value })));
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("previews and approves literal unique values through the same workbook command", async () => {
  const seed: WorkbookSnapshot = { id: "unique-ai", name: "Orders", version: 1, revision: 0, sheets: [{
    id: "orders", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "0012" } },
      { row: 0, column: 1, input: { kind: "value", value: 0.25 } },
      { row: 1, column: 0, input: { kind: "formula", formula: '="0012"' } },
      { row: 1, column: 1, input: { kind: "formula", formula: '="25%"' } }
    ], formats: [{ row: 0, column: 1, format: { numberFormat: "0%" } }]
  }] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook);
  const target = { sheetId: "orders", range: "A1:B2" };
  const kind = "extractUniqueValues", options = { name: "Distinct" };
  try {
    const help = await sdk.invoke({ operationId: "unique-help", toolName: "document_help", input: { names: ["previewTableAssembly", kind] } });
    expect(help.value).toMatchObject({ entries: [{ effect: "read" }, { effect: "write", risk: "policy" }] });
    const defaults = await sdk.invoke({ operationId: "unique-default-preview", toolName: "document_read", input: {
      query: { op: "previewTableAssembly", target, params: { kind } }
    } });
    expect(defaults.value).toMatchObject({ kind, dataRows: 2, outputs: [{ name: "唯一值", rows: 3 }] });
    const read = await sdk.invoke({ operationId: "unique-preview", toolName: "document_read", input: {
      query: { op: "previewTableAssembly", target, params: { action: { kind, options } } }
    } });
    expect(read.value).toMatchObject({ kind, dataRows: 2, outputs: [{ name: "Distinct", rows: 3,
      sample: ["唯一值", "0012", "25%"].map(value => [{ status: "value", value }]) }] });
    const pending = nextPreview(sdk);
    const running = sdk.invoke({ operationId: "unique-apply", toolName: "document_edit",
      input: { operations: [{ op: kind, target, params: options }] } });
    const review = await pending;
    expect(review.candidateText).toContain('Extract 2 data rows into "Distinct" A1:A3.');
    expect(workbook.worksheets()).toHaveLength(1);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await running).value).toMatchObject({ status: "committed", receipt: { tableAssemblyEffects: [
      { kind, targets: [{ sheet: "Distinct", range: "A1:A3" }] }
    ] } });
    expect(workbook.snapshot().sheets[1]?.cells.map(({ input }) => input)).toEqual(
      ["唯一值", "0012", "25%"].map(value => ({ kind: "value", value }))
    );
    await workbook.undo("unique-undo");
    expect(workbook.worksheets()).toHaveLength(1);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("previews and applies the same visible filter report through the assistant", async () => {
  const target = { sheetId: "orders", range: "A1:B4" };
  const range = parseWorkbookRange(target.sheetId, target.range);
  const seed: WorkbookSnapshot = { id: "filter-report-ai", name: "Orders", version: 1, revision: 0, sheets: [{
    id: target.sheetId, name: "Orders",
    cells: [["Region", "Amount"], ["East", 100], ["West", 20], ["east", 125]].flatMap((values, row) =>
      values.map((value, column) => ({ row, column, input: { kind: "value" as const, value } }))),
    autoFilter: { range, hiddenRows: [2], columns: [{ column: 0, rule: { kind: "values", values: ["East"], blanks: false } }] }
  }] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook);
  const options = { column: "A", mode: "chart" };
  try {
    const read = await sdk.invoke({ operationId: "report-preview", toolName: "document_read", input: {
      query: { op: "previewTableAssembly", target, params: { action: { kind: "exportFilterResults", options } } }
    } });
    expect(read.value).toMatchObject({ revision: 0, dataRows: 1, skippedRows: 1, outputs: [{ name: "筛选计数", rows: 2, columns: 3 }] });
    const preview = nextPreview(sdk);
    const running = sdk.invoke({ operationId: "report-apply", toolName: "document_edit",
      input: { operations: [{ op: "exportFilterResults", target, params: options }] } });
    const review = await preview;
    expect(review.candidateText).toContain('Export 1 data rows into "筛选计数" A1:C2.');
    expect(workbook.worksheets()).toHaveLength(1);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await running).value).toMatchObject({ status: "committed", receipt: { tableAssemblyEffects: [
      { kind: "exportFilterResults", targets: [{ sheet: "筛选计数", range: "A1:C2" }] }
    ] } });
    const report = workbook.worksheets().find(sheet => sheet.name === "筛选计数")!;
    expect(workbook.readCell({ sheetId: report.id, row: 1, column: 1 }).result).toEqual({ status: "value", value: 2 });
    expect(workbook.charts()[0]?.anchor.sheetId).toBe(report.id);
    await workbook.undo("report-undo");
    expect(workbook.worksheets()).toHaveLength(1);
    expect(workbook.charts()).toHaveLength(0);
    expect(workbook.filteredRows("orders")).toEqual([2]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("evaluates a staged row formula criterion and copies values recalculated after its filter", async () => {
  const target = { sheetId: "orders", range: "A1:C4" };
  const visibleTotal = "=SUBTOTAL(109,$E$2:$E$4)";
  const predicate = '=AND($A2="East",$E2>$J$1,ROW()<=4)';
  const numeric = "=1";
  const cells = [
    ["Region", "Code", "Visible total", null, "Amount"], ["East", "0007", visibleTotal, null, 10],
    ["Eastern", "0008", null, null, 20], ["East", "0007", visibleTotal, null, 30]
  ].flatMap((values, row) => values.flatMap((value, column) => value === null ? [] : [{ row, column, input:
    value === visibleTotal ? { kind: "formula" as const, formula: value } : { kind: "value" as const, value } }]));
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "advanced-ai", name: "Orders", sheets: [
    { id: "orders", name: "Orders", cells: [...cells,
      { row: 7, column: 3, input: { kind: "formula", formula: predicate } },
      { row: 8, column: 3, input: { kind: "formula", formula: numeric } },
      { row: 0, column: 9, input: { kind: "value", value: 0 } }] }
  ] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const conditions = { criteria: "D7:D9", uniqueOnly: true };
  const copy = { ...conditions, destination: { sheetId: "orders", start: "F1" } };
  const result = { sheetId: "orders", row: 1, column: 7 };
  const operations = [
    { op: "setCells", target: { sheetId: "orders", range: "J1" }, params: { value: 15 } },
    { op: "setAdvancedWorksheetFilter", target, params: conditions },
    { op: "copyAdvancedFilterResults", target, params: copy }
  ];
  try {
    const preview = await sdk.invoke({ requestId, operationId: "advanced-preview", toolName: "document_read", input: {
      query: { op: "previewTableAssembly", target, params: { action: { kind: "copyAdvancedFilterResults", options: copy } } }
    } });
    expect(preview.value).toMatchObject({ dataRows: 1, outputs: [{ target: { range: "F1:H2" } }] });
    await expect(sdk.invoke({ requestId, operationId: "advanced-evaluate", toolName: "document_read", input: {
      query: { op: "evaluateEdit", target: { sheetId: "orders", range: "H2" }, params: { operations, read: { op: "readRange" } } }
    } })).resolves.toMatchObject({ value: { status: "evaluated", changedCells: 7, result: { cells: [{ value: 30 }] } } });
    expect(workbook.filteredRows("orders")).toEqual([]);
    expect(workbook.readCell(result).input).toBeNull();
    await expect(sdk.invoke({ requestId, operationId: "advanced-filter", toolName: "document_edit", input: { operations } }))
      .resolves.toMatchObject({ value: { status: "staged", step: 1, changedCells: 7 } });
    const pending = nextPreview(sdk);
    const edit = sdk.finishRequest!(requestId, new AbortController().signal);
    const review = await pending;
    expect(review.candidateText).toContain('Apply advanced filtering to "Orders" A1:C4 using criteria from D7:D9, keeping distinct records. This will hide 2 rows.');
    expect(review.candidateText).toContain('Copy matched 1 data rows into "Orders" F1:H2.');
    expect(workbook.filteredRows("orders")).toEqual([]);
    expect(workbook.readCell(result).input).toBeNull();
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await edit;
    expect(sdk.getOperation("advanced-filter")).toMatchObject({ committed: true });
    expect(workbook.filteredRows("orders")).toEqual([1, 2]);
    expect(workbook.readCell({ ...result, column: 6 }).result).toEqual({ status: "value", value: "0007" });
    expect(workbook.readCell(result).input).toEqual({ kind: "value", value: 30 });
    await workbook.undo("undo-advanced-filter");
    expect(workbook.filteredRows("orders")).toEqual([]);
    expect(workbook.readCell(result).input).toBeNull();
    expect(workbook.readCell({ sheetId: "orders", row: 0, column: 9 }).input).toEqual({ kind: "value", value: 0 });
  } finally { sdk.releaseRequest(requestId); sdk.destroy(); await workbook.close(); }
});

it("previews the same key-based reconciliation that the assistant approves and undoes", async () => {
  /** @param rows - Workbook test rows. @returns A typed worksheet fixture. */
  const cells = (rows: readonly (readonly (string | number)[])[]) => rows.flatMap((values, row) =>
    values.map((value, column) => ({ row, column, input: { kind: "value" as const, value } })));
  const original: WorkbookSnapshot = { version: 1, id: "ledger-ai", name: "Reconcile", revision: 0, sheets: [
    { id: "orders", name: "Orders", cells: cells([["Order", "Due"], ["0007", 250]]) },
    { id: "ledger", name: "Ledger", cells: cells([
      ["Transaction", "Order", "Amount"], ["T1", "0007", 100], ["T2", "0007", 100], ["Other", "0008", 35],
      ["Repeated", "0007", 50], ["Repeated", "0007", 50]
    ]) }
  ] };
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  let canRead = true;
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizeRead: () => canRead });
  const target = { sheetId: "orders", range: "A1:B2" };
  const options = { ledger: { sheetId: "ledger", range: "A1:C6" }, primaryKey: "A", primaryAmount: "B",
    ledgerId: "A", ledgerKey: "B", ledgerAmount: "C", name: "Report", detailName: "Ledger detail" };
  const totals = [{ currency: null, expected: 250, matched: 200, difference: 50, unmatched: 35 }];
  const read = { toolName: "document_read", input: {
    query: { op: "previewTableAssembly", target, params: { action: { kind: "reconcileTables", options } } }
  } };
  try {
    const help = await sdk.invoke({ operationId: "reconcile-help", toolName: "document_help", input: { names: ["reconcileTables"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "reconcileTables", risk: "policy" }] });
    const found = await sdk.invoke({ operationId: "reconcile-preview", ...read });
    expect(found.value).toMatchObject({ revision: 0, reconciliation: { matchedRows: 2, unmatchedRows: 1, flaggedRows: 2, totals } });
    canRead = false;
    await expect(sdk.invoke({ operationId: "reconcile-forbidden", ...read })).rejects.toThrow();
    canRead = true;
    const candidate = nextPreview(sdk);
    const running = sdk.invoke({ operationId: "reconcile-submit", toolName: "document_edit",
      input: { operations: [{ op: "reconcileTables", target, params: options }] } });
    const review = await candidate;
    expect(review.candidateText).toContain('Reconcile 6 data rows into "Report" A1:I5, "Ledger detail" A1:F6.');
    expect(review.candidateText).toContain("Match 2 ledger rows.");
    expect(review.candidateText).toContain("expected 250, matched 200, difference 50, unmatched 35.");
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await running).value).toMatchObject({ status: "committed", receipt: { tableAssemblyEffects: [
      { kind: "reconcileTables", reconciliation: { totals } }
    ] } });
    const report = workbook.worksheets().find(sheet => sheet.name === "Report")!;
    expect(workbook.readCell({ sheetId: report.id, row: 1, column: 4 }).result).toEqual({ status: "value", value: 50 });
    expect(workbook.readCell({ sheetId: report.id, row: 4, column: 5 }).result).toEqual({ status: "value", value: 35 });

    const directory = await sdk.invoke({ operationId: "reconciliation-rules", toolName: "document_read", input: {} });
    expect(directory.value).toMatchObject({ sheets: expect.arrayContaining([expect.objectContaining({ sheetId: report.id, hasReconciliationRule: true })]) });
    const reuse = { ledger: options.ledger, ruleSheetId: report.id, name: "Repeated report" };
    const repeated = await sdk.invoke({ operationId: "reconcile-next-preview", toolName: "document_read", input: {
      query: { op: "previewTableAssembly", target, params: { action: { kind: "reconcileTables", options: reuse } } }
    } });
    expect(repeated.value).toMatchObject({ reconciliation: { totals } });
    const retryCandidate = nextPreview(sdk);
    const retry = sdk.invoke({ operationId: "reconcile-next-publish", toolName: "document_edit",
      input: { operations: [{ op: "reconcileTables", target, params: reuse }] } });
    const retryReview = await retryCandidate;
    expect(retryReview.candidateText).toContain('"Repeated report"');
    expect(sdk.decidePreview(retryReview.id, "approved")).toBe(true);
    expect((await retry).value).toMatchObject({ status: "committed", receipt: { tableAssemblyEffects: [{ kind: "reconcileTables", reconciliation: { totals } }] } });
    await workbook.undo("undo-reconcile-next-ai");
    expect(workbook.worksheets().some(({ name }) => name === "Repeated report")).toBe(false);
    expect(workbook.worksheets().find(({ id }) => id === report.id)?.reconciliationRule).toEqual(report.reconciliationRule);
    await workbook.undo("undo-reconcile-ai");
    expect(workbook.snapshot().sheets).toEqual(original.sheets);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("discovers a saved merge and reviews its changed and cleared areas through the central tools", async () => {
  const source = parseWorkbookRange("north", "A1:A3");
  const workbook = await openWorkbook({ id: "refresh-ai", name: "Orders", version: 1, revision: 0, sheets: [
    { id: "north", name: "North", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Order" } },
      { row: 1, column: 0, input: { kind: "value", value: "0007" } },
      { row: 2, column: 0, input: { kind: "value", value: "0008" } }
    ] },
    { id: "south", name: "South", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Order" } },
      { row: 1, column: 0, input: { kind: "value", value: "0012" } }
    ] }
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook);
  try {
    const create = workbook.prepare({ operationId: "create-merge", baseRevision: 0, commands: [{
      name: "mergeTables", target: source, params: { sources: [{ sheetId: "north", range: "A1:A3" }, { sheetId: "south", range: "A1:A2" }],
        destination: { kind: "sheet", name: "Combined" } }
    }] });
    const receipt = await workbook.commit(create.id);
    const { sheetId } = receipt.tableAssemblyEffects![0]!.targets[0]!;
    const edit = workbook.prepare({ operationId: "trim-source", baseRevision: 1, commands: [
      { name: "setCells", target: parseWorkbookRange("north", "A3"), params: { value: null } }
    ] });
    await workbook.commit(edit.id);
    const directory = await sdk.invoke({ operationId: "merge-directory", toolName: "document_read", input: {} });
    expect(directory.value).toMatchObject({ sheets: expect.arrayContaining([expect.objectContaining({
      sheetId, mergeResult: { range: "A1:A4", ref: expect.any(String), autoRefresh: false }
    })]) });
    const help = await sdk.invoke({ operationId: "refresh-help", toolName: "document_help", input: { names: ["remergeTables"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "remergeTables", effect: "write", risk: "policy" }] });
    const target = { sheetId, range: "A1" };
    const preview = await sdk.invoke({ operationId: "refresh-plan", toolName: "document_read", input: {
      query: { op: "previewTableAssembly", target, params: { kind: "remergeTables" } }
    } });
    expect(preview.value).toMatchObject({ dataRows: 2, cleared: [{ sheet: "Combined", range: "A4" }] });

    const pending = nextPreview(sdk);
    const running = sdk.invoke({ operationId: "refresh-existing", toolName: "document_edit", input: {
      operations: [{ op: "remergeTables", target, params: { overwrite: true } }]
    } });
    const review = await pending;
    expect(review.candidateText).toContain('Clear the old result at "Combined" A4.');
    const expired = { sheetId, row: 3, column: 0 };
    expect(workbook.readCell(expired).input).toEqual({ kind: "value", value: "0012" });
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await running).value).toMatchObject({ status: "committed", receipt: { tableAssemblyEffects: [
      { kind: "remergeTables", targets: [{ sheet: "Combined", range: "A1:A3" }], cleared: [{ sheet: "Combined", range: "A4" }] }
    ] } });
    expect(workbook.readCell(expired).input).toBeNull();
    await workbook.undo("undo-approved-refresh");
    expect(workbook.readCell(expired).input).toEqual({ kind: "value", value: "0012" });

    const setting = nextPreview(sdk);
    const enable = sdk.invoke({ operationId: "enable-merge-refresh", toolName: "document_edit", input: {
      operations: [{ op: "setMergeAutoRefresh", target, params: { enabled: true } }]
    } });
    const settingReview = await setting;
    expect(settingReview.candidateText).toContain('Enable automatic refresh for "Combined".');
    expect(workbook.tableMergeRecipes()[0]!.options.autoRefresh).toBeUndefined();
    expect(sdk.decidePreview(settingReview.id, "approved")).toBe(true);
    expect((await enable).value).toMatchObject({ status: "committed", receipt: { mergeAutoRefreshChanges: [{ sheetId, before: false, after: true }] } });
    const reread = await sdk.invoke({ operationId: "auto-merge-directory", toolName: "document_read", input: {} });
    expect(reread.value).toMatchObject({ sheets: expect.arrayContaining([expect.objectContaining({
      sheetId, mergeResult: expect.objectContaining({ autoRefresh: true })
    })]) });

    const derived = nextPreview(sdk);
    const changeSource = sdk.invoke({ operationId: "edit-merge-source", toolName: "document_edit", input: {
      operations: [{ op: "setCells", target: { sheetId: "north", range: "A2" }, params: { value: "0009" } }]
    } });
    const derivedReview = await derived;
    expect(derivedReview.candidateText).toContain('Clear the old result at "Combined" A4.');
    expect(sdk.decidePreview(derivedReview.id, "approved")).toBe(true);
    expect((await changeSource).value).toMatchObject({ status: "committed", receipt: { tableAssemblyEffects: [{ kind: "remergeTables" }] } });
    expect(workbook.readCell({ sheetId, row: 1, column: 0 }).input).toMatchObject({ value: "0009" });
    await workbook.undo("undo-auto-refresh-source");
    expect(workbook.readCell(expired).input).toMatchObject({ value: "0012" });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("refreshes saved merges on explicit calculation while honoring the workbook's manual mode", async () => {
  const source = parseWorkbookRange("north", "A1:A2");
  const workbook = await openWorkbook({ id: "manual-auto-merge", name: "Orders", version: 1, revision: 0, sheets: [
    { id: "north", name: "North", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Amount" } },
      { row: 1, column: 0, input: { kind: "formula", formula: "=B2*2" } },
      { row: 1, column: 1, input: { kind: "value", value: 5 } }
    ] },
    { id: "south", name: "South", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Amount" } },
      { row: 1, column: 0, input: { kind: "value", value: 30 } }
    ] }
  ] }, { calculation: openUniverWorkbookCalculation });
  try {
    const create = workbook.prepare({ operationId: "create-recalculated-merge", baseRevision: 0, commands: [{
      name: "mergeTables", target: source, params: { autoRefresh: true, sources: [{ sheetId: "north", range: "A1:A2" },
        { sheetId: "south", range: "A1:A2" }] }
    }] });
    const receipt = await workbook.commit(create.id);
    const { sheetId } = receipt.tableAssemblyEffects![0]!.targets[0]!;
    const address = { sheetId, row: 1, column: 0 };
    const manual = await prepareWorkbookEdit(workbook, { operationId: "switch-manual", baseRevision: workbook.revision, commands: [
      { name: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual" } }
    ] });
    await workbook.commit(manual.candidate.id);
    const changed = await prepareWorkbookEdit(workbook, { operationId: "write-manual-precedent", baseRevision: workbook.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("north", "B2"), params: { value: 10 } }
    ] });
    await workbook.commit(changed.candidate.id);
    expect(workbook.readCell(address).input).toMatchObject({ value: 10 });

    const recalculate = await prepareWorkbookEdit(workbook, { operationId: "recalculate-source", baseRevision: workbook.revision, commands: [
      { name: "recalculate", target: "workbook", params: { sheetId: "north" } }
    ] });
    expect(recalculate.candidate.tableAssemblyEffects).toMatchObject([{ kind: "remergeTables" }]);
    await workbook.commit(recalculate.candidate.id);
    expect(workbook.readCell(address).input).toMatchObject({ value: 20 });
    await workbook.undo("undo-manual-recalculate");
    expect(workbook.readCell(address).input).toMatchObject({ value: 10 });
    await workbook.redo("redo-manual-recalculate");
    expect(workbook.readCell(address).input).toMatchObject({ value: 20 });
  } finally { await workbook.close(); }
});

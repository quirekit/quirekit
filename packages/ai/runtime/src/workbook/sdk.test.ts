import { expect, it, vi } from "vitest";
import { Type } from "typebox";
import { defaultWorkbookWorksheetView, defineWorkbookCommand, openWorkbook, parseWorkbookRange, readWorkbookDashboard, workbookDateSerial,
  type WorkbookRasterAsset, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import type { QuireDocumentPreview, QuireDocumentSdk } from "../document-sdk/types";
import { createQuireAiWorkbookSdk } from "./index";

const sheet = "orders";
const original: WorkbookSnapshot = {
  version: 1, id: "ledger", name: "回款", revision: 0, sheets: [
    { id: sheet, name: "订单", cells: [
      { row: 1, column: 0, input: { kind: "value", value: "0007" } },
      { row: 2, column: 0, input: { kind: "value", value: "0008" } },
      { row: 3, column: 0, input: { kind: "value", value: "0009" } },
      { row: 1, column: 1, input: { kind: "value", value: "华南" } },
      { row: 2, column: 1, input: { kind: "value", value: "华东" } },
      { row: 3, column: 1, input: { kind: "value", value: "华东" } },
      { row: 1, column: 2, input: { kind: "value", value: 1000 } },
      { row: 2, column: 2, input: { kind: "value", value: 250 } },
      { row: 3, column: 2, input: { kind: "value", value: 120 } },
      { row: 1, column: 3, input: { kind: "value", value: 1000 } },
      { row: 2, column: 3, input: { kind: "value", value: 200 } }
    ] },
    { id: "summary", name: "汇总", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=SUM('订单'!E2:E4)" } }] }
  ]
};

/**
 * @param sdk - Active workbook Document SDK.
 * @returns The next detached preview, with its event listener removed.
 */
function nextPreview(sdk: QuireDocumentSdk): Promise<QuireDocumentPreview> {
  return new Promise(resolve => {
    const unsubscribe = sdk.subscribe(event => {
      if (event.type !== "preview") return;
      unsubscribe();
      resolve(event.preview);
    });
  });
}

it("reads A1 addresses on the worksheet captured at the start of the request", async () => {
  const workbook = await openWorkbook({ ...original, sheets: original.sheets.map(entry => entry.id === sheet ? {
    ...entry, formats: [{ row: 2, column: 1, format: { background: "#F5B942" } }]
  } : entry) });
  let activeSheet: string | undefined = sheet;
  let allowed = true;
  const sdk = createQuireAiWorkbookSdk(workbook, {
    selection: () => activeSheet ? parseWorkbookRange(activeSheet, "A1:B4") : null,
    authorizeRead: () => allowed
  });
  const { id: requestId } = sdk.captureRequest();
  try {
    const descriptor = sdk.tools(requestId).find(tool => tool.name === "document_read");
    expect(descriptor?.parameters).toMatchObject({
      type: "object", properties: { range: { type: "string" }, query: expect.any(Object) }
    });
    expect(descriptor?.modelParameters).toMatchObject({ type: "object", properties: { query: { type: "object" } } });
    const invalidQuery = { requestId, toolName: "document_read", operationId: "invalid-query", input: {
      query: { op: "readRange", target: { sheetId: sheet, range: "B3" }, params: { limit: 0 } }
    } };
    expect(sdk.checkInput(invalidQuery)).toContain("/query/params/limit");
    await expect(sdk.invoke(invalidQuery)).rejects.toMatchObject({ code: "invalid-input" });
    activeSheet = "summary";
    expect(sdk.describeRequest?.(requestId)).toContain('{"sheetId":"orders","range":"A1:B4"}');
    expect(sdk.describeRequest?.(requestId)).toContain('{"sheetId":"summary","name":"汇总"}');
    const read = { requestId, toolName: "document_read", operationId: "direct-color", input: { range: "B3" } };
    await expect(sdk.invoke(read)).resolves.toMatchObject({ value: {
      source: { sheet: "订单", sheetId: sheet, range: "B3" }, target: { sheetId: sheet, range: "B3" },
      cells: [{ address: "B3", value: "华东", format: { background: "#F5B942" } }]
    } });
    const explicit = await sdk.invoke({ ...read, operationId: "explicit-sheet", input: {
      sheetId: "summary", range: "A1", includeFormat: false
    } });
    expect(explicit.value).toMatchObject({ target: { sheetId: "summary", range: "A1" } });
    expect(explicit.summary).not.toContain('"format":');
    const page = await sdk.invoke({ ...read, operationId: "direct-page", input: { range: "B2:B4", limit: 1 } });
    expect(page.value).toMatchObject({ nextOffset: 1, cells: [{ address: "B2", value: "华南" }] });
    expect(page.summary).not.toContain('"format":');
    await expect(sdk.invoke({ ...read, operationId: "mixed-modes", input: { range: "B3", selection: {} } }))
      .rejects.toMatchObject({ code: "invalid-input" });
    await expect(sdk.invoke({ ...read, operationId: "no-range", input: { sheetId: sheet } }))
      .rejects.toMatchObject({ code: "invalid-input" });

    activeSheet = undefined;
    const { id: noSelection } = sdk.captureRequest();
    expect(sdk.describeRequest?.(noSelection)).toContain('{"sheetId":"orders","name":"订单"}');
    await expect(sdk.invoke({ ...read, requestId: noSelection, operationId: "no-selection" }))
      .rejects.toMatchObject({ code: "invalid-input", message: expect.stringContaining("sheetId") });
    allowed = false;
    expect(sdk.describeRequest?.(requestId)).toBeUndefined();
    await expect(sdk.invoke({ ...read, operationId: "read-revoked" })).rejects.toMatchObject({ code: "permission-denied" });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("requires approval for range comments and reads their full scope from an interior cell", async () => {
  const workbook = await openWorkbook(original, { commentActor: () => ({ id: "reviewer", name: "审核人" }) });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "full-access" });
  const target = { sheetId: sheet, range: "C2:D3" };
  const text = "请复核付款凭证\n金额与日期均需核对。";
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "comment-help", input: { names: ["cellComments", "addCellComment"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "cellComments", effect: "read" }, { name: "addCellComment", effect: "write", risk: "policy" }] });
    for (const decision of ["rejected", "approved"] as const) {
      const ready = nextPreview(sdk);
      const write = sdk.invoke({ toolName: "document_edit", operationId: "comment-" + decision, input: { operations: [
        { op: "addCellComment", target, params: { text } }
      ] } });
      const review = await ready;
      expect(review.candidateText).toContain("订单!C2:D3 · 审核人\n" + text);
      expect(workbook.commentThreads()).toHaveLength(0);
      expect(sdk.decidePreview(review.id, decision)).toBe(true);
      const { value } = await write;
      expect(value).toMatchObject(decision === "approved" ? { status: "committed", receipt: { changedCells: 0, commentChangeCount: 1 } } : { status: "rejected" });
      expect(JSON.stringify(value)).not.toContain("金额与日期均需核对");
    }
    const query = { op: "cellComments", target: { ...target, range: "D3" }, params: { threadId: workbook.commentThreads()[0]!.id } };
    const result = await sdk.invoke({ toolName: "document_read", operationId: "read-comment", input: { query } });
    expect(result.value).toMatchObject({ comments: [{ range: "C2:D3", text, author: "审核人", root: true }], totalMessages: 1, nextOffset: null });
    const other = await sdk.invoke({ toolName: "document_read", operationId: "outside-comment", input: { query: { ...query, target: { ...target, range: "C4" } } } });
    expect(other.value).toMatchObject({ comments: [], totalMessages: 0 });
    await workbook.undo("undo-ai-comment");
    expect(workbook.commentThreads()).toHaveLength(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews the two discussion locations before a cross-sheet cut without quoting previous messages", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "full-access" });
  const text = "请单独确认收款人";
  const source = parseWorkbookRange(sheet, "A2:B3");
  const target = { sheetId: "summary", range: "G6:H7" };
  try {
    const edit = sdk.tools().find(tool => tool.name === "document_edit");
    expect(edit?.description).toContain('{"sourceSheetId":"source-sheet-id","source":"A1:B2"}');
    await workbook.commit(workbook.prepare({ operationId: "seed-review", baseRevision: workbook.revision,
      commands: [{ name: "addCellComment", target: source, params: { text } }] }).id);
    const thread = workbook.commentThreads()[0]!;
    for (const decision of ["rejected", "approved"] as const) {
      const ready = nextPreview(sdk);
      const write = sdk.invoke({ toolName: "document_edit", operationId: "cut-" + decision, input: { operations: [
        { op: "moveCells", target, params: { sourceSheetId: sheet, source: "A2:B3" } }
      ] } });
      const review = await ready;
      expect(review.candidateText).toContain("Move the discussion from 订单!A2:B3 to 汇总!G6:H7.");
      expect(review.candidateText).not.toContain(text);
      expect(workbook.commentThreadsIn(source)).toEqual([thread]);
      expect(sdk.decidePreview(review.id, decision)).toBe(true);
      const { value } = await write;
      expect(value).toMatchObject(decision === "approved" ? { status: "committed", receipt: {
        commentChangeCount: 1, commentChanges: [{ threadId: thread.id, before: { sheetId: sheet, range: "A2:B3" }, after: target }]
      } } : { status: "rejected" });
      expect(JSON.stringify(value)).not.toContain(text);
    }
    const query = { op: "cellComments", target: { ...target, range: "H7" }, params: { threadId: thread.id } };
    const read = await sdk.invoke({ toolName: "document_read", operationId: "after-cut", input: { query } });
    expect(read.value).toMatchObject({ comments: [{ ...target, threadId: thread.id, text }] });
    await workbook.undo("undo-ai-cut");
    expect(workbook.commentThreadsIn(source)).toEqual([thread]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("previews references, dropdown sources and links before approving a single cross-sheet cut", async () => {
  const amounts = parseWorkbookRange(sheet, "C2:C4");
  const workbook = await openWorkbook({ ...original,
    sheets: original.sheets.map(entry => entry.id !== sheet ? entry : { ...entry,
      hyperlinks: [{ row: 0, column: 5, hyperlink: { target: { kind: "worksheet", range: amounts } } }],
      validations: [{ range: parseWorkbookRange(sheet, "F2:F4"),
        definition: { type: "list", source: { kind: "range", a1: "C2:C4" } } }]
    }),
    definedNames: [{ id: "amounts", name: "应收额", target: { kind: "range", range: amounts } }]
  }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "full-access" });
  const source = { sheetId: sheet, range: "C2:C4" };
  const target = { sheetId: "summary", range: "H6:H8" };
  try {
    await workbook.commit(workbook.prepare({ operationId: "chart", baseRevision: 0, commands: [{
      name: "createChart", target: parseWorkbookRange("summary", "A10"),
      params: { type: "column", title: "应收趋势", binding: { series: [{ values: source }] } }
    }] }).id);
    const before = workbook.snapshot();
    for (const decision of ["rejected", "approved"] as const) {
      const ready = nextPreview(sdk);
      const write = sdk.invoke({ toolName: "document_edit", operationId: "move-" + decision, input: { operations: [
        { op: "moveCells", target, params: { sourceSheetId: sheet, source: source.range } }
      ] } });
      const review = await ready;
      expect(review.sourceDocument).toMatchObject({
        validations: [{ range: "F2:F4", definition: { source: { a1: "C2:C4" } } }],
        cells: expect.arrayContaining([expect.objectContaining({ input: expect.stringContaining("hyperlink 订单!C2:C4") })]),
        definedNames: [{ name: "应收额", refersTo: "='订单'!$C$2:$C$4" }],
        charts: [{ binding: { series: [{ values: source }] } }]
      });
      expect(review.candidateDocument).toMatchObject({
        validations: [{ range: "F2:F4", definition: { source: { sheetId: "summary", a1: "H6:H8" } } }],
        cells: expect.arrayContaining([expect.objectContaining({ input: expect.stringContaining("hyperlink 汇总!H6:H8") })]),
        definedNames: [{ name: "应收额", refersTo: "='汇总'!$H$6:$H$8" }],
        charts: [{ binding: { series: [{ values: target }] } }]
      });
      expect(review.candidateText).toContain("汇总!H6:H8");
      expect(workbook.snapshot()).toEqual(before);
      expect(sdk.decidePreview(review.id, decision)).toBe(true);
      expect((await write).value).toMatchObject({ status: decision === "approved" ? "committed" : "rejected" });
    }
    const range = parseWorkbookRange("summary", target.range);
    expect(workbook.definedNames()[0]?.target).toMatchObject({ range });
    expect(workbook.charts()[0]?.binding.series[0]?.values).toEqual(range);
    expect(workbook.readCell({ sheetId: sheet, row: 0, column: 5 }).hyperlink?.target).toMatchObject({ range });
    expect(workbook.validationAt({ sheetId: sheet, row: 1, column: 5 })?.options).toEqual([1000, 250, 120]);
    await workbook.undo("undo-cut");
    expect(workbook.snapshot()).toMatchObject({ definedNames: before.definedNames, charts: before.charts, sheets: before.sheets });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews regional deletions even when the shifted lane has no stored cells", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "full-access" });
  const target = { sheetId: sheet, range: "H9:I10" };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "cell-shift-help", input: { names: ["insertCells", "deleteCells"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "insertCells", effect: "write" }, { name: "deleteCells", effect: "write", risk: "policy" }] });
    const ready = nextPreview(sdk);
    const commit = sdk.invoke({ toolName: "document_edit", operationId: "delete-empty-cells", input: { operations: [
      { op: "deleteCells", target, params: { direction: "up" } }
    ] } });
    const review = await ready;
    expect(review.candidateText).toContain('Delete cells in "订单" H9:I10 and shift the other cells up.');
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await commit).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, cellShifts: [{ direction: "up" }] } });
    expect((await workbook.undo("undo-ai-shift"))?.cellShifts).toMatchObject([{ direction: "down" }]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("includes the relocated chart source in the same column-move approval", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "full-access" });
  try {
    const before = workbook.prepare({ operationId: "chart-on-summary", baseRevision: 0, commands: [{
      name: "createChart", target: parseWorkbookRange("summary", "B8"), params: { type: "column", title: "应收",
        binding: { series: [{ values: { sheetId: sheet, range: "C2:C4" } }] } }
    }] });
    await workbook.commit(before.id);
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "move-live-source", input: { operations: [
      { op: "moveColumns", target: { sheetId: sheet, range: "C1" }, params: { destination: 8 } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain("Move column C to H on 订单.");
    expect(preview.candidateText).toContain('Update column chart "应收" on "汇总"');
    expect(preview.candidateText).toContain("订单!H2:H4");
    expect(workbook.charts()[0]?.binding.series[0]?.values).toEqual(parseWorkbookRange(sheet, "C2:C4"));
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { chartChanges: expect.any(Array) } });
    expect(workbook.charts()[0]?.binding.series[0]?.values).toEqual(parseWorkbookRange(sheet, "H2:H4"));
    await workbook.undo("undo-live-source");
    expect(workbook.charts()[0]?.binding.series[0]?.values).toEqual(parseWorkbookRange(sheet, "C2:C4"));
  } finally { sdk.destroy(); await workbook.close(); }
});

it("uses the same whole-row move command and requires review in full access mode", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "full-access" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "axis-move-help", input: { names: ["moveRows", "moveColumns"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "moveRows", effect: "write", risk: "policy" },
      { name: "moveColumns", effect: "write", risk: "policy" }] });
    for (const decision of ["rejected", "approved"] as const) {
      const ready = nextPreview(sdk);
      const pending = sdk.invoke({ toolName: "document_edit", operationId: "move-rows-" + decision, input: { operations: [
        { op: "moveRows", target: { sheetId: sheet, range: "A2" }, params: { destination: 8 } }
      ] } });
      const review = await ready;
      expect(review.candidateText).toContain("Move row 2 to 8 on 订单.");
      expect(workbook.revision).toBe(0);
      expect(sdk.decidePreview(review.id, decision)).toBe(true);
      expect((await pending).value).toMatchObject(decision === "rejected" ? { status: "rejected" }
        : { status: "committed", receipt: { axisMoves: [{ axis: "row", index: 1, destination: 7, count: 1 }] } });
    }
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 0 }).input).toBeNull();
    expect(workbook.readCell({ sheetId: sheet, row: 7, column: 0 }).input).toMatchObject({ value: "0007" });
    expect((await workbook.undo("undo-ai-axis-move"))?.axisMoves).toMatchObject([{ axis: "row", index: 7, destination: 1 }]);
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 0 }).input).toMatchObject({ value: "0007" });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("discovers the same table-style command as the ribbon, reviews the format and preserves workbook values", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A2:B3" };
  const address = { sheetId: sheet, row: 1, column: 0 };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "style-help", input: { names: ["applyTableStyle"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "applyTableStyle", category: "Format", effect: "write" }] });
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "style-automation", input: { operations: [
      { op: "applyTableStyle", target, params: { preset: "violet", firstColumn: true, palette: { heading: "#28394E", headingText: "#F0F4FA" } } }
    ] } });
    const review = await ready;
    expect(workbook.revision).toBe(0);
    expect(workbook.readFormat(address)).toEqual({});
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 4 } });
    expect(workbook.readFormat(address)).toMatchObject({ background: "#28394E", color: "#F0F4FA", bold: true });
    expect(workbook.readCell(address).input).toEqual({ kind: "value", value: "0007" });
    await workbook.undo("undo-ai-style");
    expect(workbook.readFormat(address)).toEqual({});
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews and applies the same decimal precision adjustment as the worksheet toolbar", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const address = { sheetId: sheet, row: 1, column: 2 };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "decimal-help", input: { names: ["adjustDecimalPlaces"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "adjustDecimalPlaces", category: "Format", effect: "write" }] });
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "review-decimals", input: { operations: [
      { op: "adjustDecimalPlaces", target: { sheetId: sheet, range: "C2:C4" }, params: { delta: 1 } }
    ] } });
    const review = await ready;
    expect(workbook.revision).toBe(0);
    expect(review.candidateText).toContain("0.0");
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 3 } });
    expect(workbook.readFormat(address).numberFormat).toBe("0.0");
    expect(workbook.readCell(address).input).toEqual({ kind: "value", value: 1000 });
    await workbook.undo("undo-decimal-adjustment");
    expect(workbook.readFormat(address).numberFormat).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews saved view changes through the workbook tools even when no cells change", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "view-help", input: { names: ["setWorksheetView"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "setWorksheetView", effect: "write" }] });
    const settings = { freeze: { rows: 2, columns: 1 }, zoomPercent: 125 };
    const previewReady = nextPreview(sdk);
    const proposed = sdk.invoke({ toolName: "document_edit", operationId: "freeze-sheet", input: { operations: [
      { op: "setWorksheetView", target: { sheetId: sheet, range: "A1" }, params: settings }
    ] } });
    const preview = await previewReady;
    expect(preview.candidateText).toContain('Update the view of "订单". Freeze 2 leading rows and 1 leading column. Set zoom to 125%.');
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await proposed).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, viewChanges: [{ after: settings }] } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-view", input: {} });
    expect(read.value).toMatchObject({ sheets: [{ sheetId: sheet, view: settings }, { sheetId: "summary" }] });
    await workbook.undo("undo-ai-view");
    expect(workbook.worksheetView(sheet).freeze).toEqual({ rows: 0, columns: 0 });
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews durable print layout settings in A1 coordinates and publishes no cell changes", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const layout = { areas: ["A3:D40", "A51:D80"], titleRows: "1:2", bottomTitleRows: "81:82", titleColumns: "A:A", landscape: true,
      horizontalCentered: true, verticalCentered: true,
      scaling: { kind: "fit", width: 1, height: 0 }, rowBreaks: ["21", "54"], columnBreaks: ["D"], firstPageNumber: 7,
      pageText: { footer: { center: { text: "{{page}} / {{pages}}" } }, first: {} } };
    const reviewReady = nextPreview(sdk);
    const edit = sdk.invoke({ toolName: "document_edit", operationId: "print-settings", input: { operations: [
      { op: "setWorksheetPrintLayout", target: { sheetId: sheet, range: "A1" }, params: { layout } }
    ] } });
    const review = await reviewReady;
    expect(review.candidateText).toContain("Print A3:D40, A51:D80 on A4 landscape pages. Repeat rows 1:2 and columns A:A and rows 81:82 at the bottom.");
    expect(review.candidateText).toContain("Position the body centered horizontally and centered vertically");
    expect(review.candidateText).toContain("Use manual page breaks before rows 21, 54 and columns D when using percentage scaling");
    expect(review.candidateText).toContain("Start page numbering at 7");
    expect(review.candidateText).toContain('regular footer center: "{{page}} / {{pages}}"');
    expect(workbook.worksheetView(sheet).printLayout).toBeUndefined();
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await edit).value).toMatchObject({ status: "committed", receipt: { changedCells: 0 } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-print-settings", input: {} });
    expect(read.value).toMatchObject({ sheets: [{ sheetId: sheet, view: { printLayout: layout } }, { sheetId: "summary" }] });
    await workbook.undo("undo-ai-print-layout");
    expect(workbook.worksheetView(sheet).printLayout).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("lets the assistant reuse a worksheet watermark after approval while keeping local media out of its tools", async () => {
  const tile: WorkbookRasterAsset = { id: "watermark", mimeType: "image/png",
    data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII=" };
  const workbook = await openWorkbook({ ...original, imageAssets: [tile], sheets: original.sheets.map(item => item.id === sheet
    ? { ...item, view: { ...defaultWorkbookWorksheetView, backgroundAssetId: tile.id } } : item) });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-watermark", input: {} });
    expect(read.value).toMatchObject({ sheets: [{ sheetId: sheet, view: { backgroundAssetId: tile.id } }, { sheetId: "summary" }] });
    const help = await sdk.invoke({ toolName: "document_help", operationId: "watermark-help",
      input: { names: ["setWorksheetBackground", "setWorkbookBackground"] } });
    expect(help.summary).not.toContain("imageAssets");
    expect(JSON.stringify(help.value)).not.toContain(tile.data);
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "external-watermark", input: { operations: [
      { op: "setWorkbookBackground", target: "workbook", params: { assetId: tile.id, imageAssets: [tile] } }
    ] } })).rejects.toThrow(/using the workbook editor/u);
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "copy-watermark", input: { operations: [
      { op: "setWorkbookBackground", target: "workbook", params: { assetId: tile.id } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain('Update the view of "汇总". Set the repeating worksheet background.');
    expect(workbook.worksheetView("summary").backgroundAssetId).toBeUndefined();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 0 } });
    expect(workbook.worksheetView("summary").backgroundAssetId).toBe(tile.id);
    await workbook.undo("undo-copied-watermark");
    expect(workbook.worksheetView("summary").backgroundAssetId).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("waits for approval before applying a row or column dimension command with no changed cells", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "dimensions-help", input: { names: ["setWorksheetDimension"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "setWorksheetDimension", effect: "write" }] });
    const ready = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "columns-width", input: { operations: [{
      op: "setWorksheetDimension", target: { sheetId: sheet, range: "C2:D2" }, params: { axis: "column", size: 28, hidden: true }
    }] } });
    const preview = await ready;
    expect(preview.candidateText).toContain('On "订单", column C:D will set size to 28 characters and hide.');
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await result).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, dimensions: {
      count: 1, areas: [{ axis: "column", range: "C:D", after: { size: 28, hidden: true } }]
    } } });
    expect(workbook.readAxisDimension(sheet, "column", 3)).toEqual({ size: 28, hidden: true });
    await workbook.undo("undo-ai-dimensions");
    expect(workbook.readAxisDimension(sheet, "column", 3)).toEqual({ hidden: false });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a checkbox column with used-row defaults and toggles later values via the workbook commands", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "checkbox-column", input: { operations: [{
      op: "setCellCheckboxes", target: { sheetId: sheet, range: "H3:H1048576" }, params: { enabled: true, initializeBlank: "usedRows" }
    }] } });
    const preview = await ready;
    expect(preview.candidateText).toContain('Add checkboxes in "订单" H3:H1048576.');
    expect(workbook.checkboxRanges(sheet)).toEqual([]);
    expect(workbook.readCell({ sheetId: sheet, row: 2, column: 7 }).input).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 2,
      checkboxes: { addedCount: 1, added: [{ sheetId: sheet, range: "H3:H1048576" }] }
    } });
    expect(workbook.readCell({ sheetId: sheet, row: 2, column: 7 }).input).toEqual({ kind: "value", value: false });
    expect(workbook.readCell({ sheetId: sheet, row: 3, column: 7 }).input).toEqual({ kind: "value", value: false });
    expect(workbook.readCell({ sheetId: sheet, row: 4, column: 7 }).input).toBeNull();
    const read = await sdk.invoke({ toolName: "document_read", operationId: "checkboxes-read", input: { query: {
      op: "checkboxRanges", target: { sheetId: sheet, range: "G1:I10" }
    } } });
    expect(read.value).toMatchObject({ checkboxCount: 1, checkboxes: [{ range: "H3:H10" }] });
    const toggleReady = nextPreview(sdk);
    const toggle = sdk.invoke({ toolName: "document_edit", operationId: "checkbox-toggle", input: { operations: [{
      op: "toggleCellCheckboxes", target: { sheetId: sheet, range: "H5" }, params: {}
    }] } });
    const review = await toggleReady;
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await toggle).value).toMatchObject({ status: "committed", receipt: { changedCells: 1 } });
    expect(workbook.readCell({ sheetId: sheet, row: 4, column: 7 }).input).toEqual({ kind: "value", value: true });
    await workbook.undo("undo-ai-toggle");
    expect(workbook.readCell({ sheetId: sheet, row: 4, column: 7 }).input).toBeNull();
    expect(workbook.checkboxRanges(sheet)).toEqual([parseWorkbookRange(sheet, "H3:H1048576")]);
    await workbook.undo("undo-ai-checkbox-column");
    expect(workbook.readCell({ sheetId: sheet, row: 2, column: 7 }).input).toBeNull();
    expect(workbook.checkboxRanges(sheet)).toEqual([]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("lists defined names through the central SDK and reviews a metadata-only definition", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const waiting = nextPreview(sdk);
    const operation = sdk.invoke({ toolName: "document_edit", operationId: "make-name", input: { operations: [
      { op: "defineWorkbookName", target: { sheetId: sheet, range: "C2:C4" }, params: { id: "payments", name: "订单金额" } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain('Define "订单金额" (Workbook)');
    expect(workbook.definedNames()).toHaveLength(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await expect(operation).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 0, revision: 1 } } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "names", input: { definedNames: {} } });
    expect(read.value).toMatchObject({ definedNameCount: 1, definedNames: [{ name: "订单金额", refersTo: "='订单'!$C$2:$C$4" }] });
    await workbook.undo("undo name");
    expect(workbook.definedNames()).toHaveLength(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews the same native PivotTable commands as the ribbon and keeps source records out of the AI protocol", async () => {
  const orders = original.sheets[0]!;
  const fields = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...fields.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const source = { sheetId: sheet, range: "A1:D4" };
    const target = { sheetId: "summary", range: "A3" };
    const layout = { source, rowFields: [1, 3], columnFields: [], values: [{ field: 2, aggregate: "sum" }], filters: [] };
    const subtotals = [{ field: 1, aggregate: "average" }];
    const help = await sdk.invoke({ toolName: "document_help", operationId: "pivot-help", input: { names: ["setPivotTable"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "setPivotTable", category: "PivotTables", effect: "write" }] });
    const waiting = nextPreview(sdk);
    const write = sdk.invoke({ toolName: "document_edit", operationId: "pivot-build", input: { operations: [
      { op: "setPivotTable", target, params: { name: "地区汇总", ...layout, subtotals } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain('Create PivotTable "地区汇总" in "汇总" A3:C9');
    expect(preview.candidateText).toContain("Subtotals for 地区 (average)");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    const receipt = await write;
    expect(receipt.value).toMatchObject({ status: "committed", receipt: { pivotChangeCount: 1 } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "pivot-read", input: { pivotTables: {} } });
    const id = workbook.pivotTables()[0]!.id;
    expect(workbook.readCell({ sheetId: "summary", row: 7, column: 2 }).result).toEqual({ status: "value", value: 185 });
    expect(read.value).toMatchObject({ pivotTableCount: 1, pivotTables: [{ id, source, recordCount: 3, subtotals,
      fields: [{ index: 1, name: "地区" }, { index: 3, name: "已收金额" }, { index: 2, name: "应收金额" }] }] });
    for (const payload of [preview.candidateDocument, receipt.value, read.value]) {
      expect(JSON.stringify(payload)).not.toMatch(/"cache"|0007/u);
    }

    const renamed = nextPreview(sdk);
    const rename = sdk.invoke({ toolName: "document_edit", operationId: "pivot-rename", input: { operations: [
      { op: "setPivotTable", target, params: { id, name: "地区订单汇总", ...layout } }
    ] } });
    expect(sdk.decidePreview((await renamed).id, "approved")).toBe(true);
    await expect(rename).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 0, pivotChangeCount: 1 } } });
    expect(workbook.pivotTables()[0]?.subtotals).toEqual(subtotals);
    await workbook.undo("undo-pivot-rename");
    expect(workbook.pivotTables()[0]?.name).toBe("地区汇总");
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews ordered value rows, drill-through records and a later rename through native commands", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const target = { sheetId: "summary", range: "A3" };
    const layout = { source: { sheetId: sheet, range: "A1:D4" }, rowFields: [1], columnFields: [], filters: [],
      values: [{ field: 2, aggregate: "max" }, { field: 2, aggregate: "sum" }] };
    const valuesAxis = { axis: "row", position: 0 };
    const waiting = nextPreview(sdk);
    const write = sdk.invoke({ toolName: "document_edit", operationId: "values-as-rows", input: { operations: [
      { op: "setPivotTable", target, params: { name: "按指标纵排", ...layout, valuesAxis } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain("Values on rows at the beginning.");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await expect(write).resolves.toMatchObject({ value: { status: "committed" } });
    const id = workbook.pivotTables()[0]!.id;
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-value-axis", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [{ id, valuesAxis }] });
    expect(workbook.readCell({ sheetId: "summary", row: 4, column: 2 }).result).toEqual({ status: "value", value: 250 });
    expect(workbook.readCell({ sheetId: "summary", row: 6, column: 2 }).result).toEqual({ status: "value", value: 370 });

    const detailCell = { sheetId: "summary", range: "C7" };
    const detailOptions = { id, name: "华东订单明细" };
    const detailHelp = await sdk.invoke({ toolName: "document_help", operationId: "pivot-detail-help", input: { names: ["showPivotDetails"] } });
    expect(detailHelp.value).toMatchObject({ entries: [{ name: "showPivotDetails", category: "PivotTables", effect: "write" }] });
    const beforeDetail = await sdk.invoke({ toolName: "document_read", operationId: "pivot-detail-plan", input: { query: {
      op: "previewTableAssembly", target: detailCell, params: { action: { kind: "showPivotDetails", options: detailOptions } }
    } } });
    expect(beforeDetail.value).toMatchObject({ kind: "showPivotDetails", dataRows: 2, outputs: [{ name: "华东订单明细", rows: 3 }] });
    const detailReview = nextPreview(sdk);
    const details = sdk.invoke({ toolName: "document_edit", operationId: "pivot-detail", input: { operations: [
      { op: "showPivotDetails", target: detailCell, params: detailOptions }
    ] } });
    const detail = await detailReview;
    expect(detail.candidateText).toContain('Extract 2 data rows into "华东订单明细" A1:D3.');
    expect(detail.candidateText).toContain('PivotTable value at "汇总" C7');
    expect(workbook.worksheets()).toHaveLength(2);
    expect(sdk.decidePreview(detail.id, "approved")).toBe(true);
    await expect(details).resolves.toMatchObject({ value: { status: "committed", receipt: { tableAssemblyEffects: [{ kind: "showPivotDetails", dataRows: 2 }] } } });
    const detailId = workbook.worksheets()[2]!.id;
    expect(workbook.readCell({ sheetId: detailId, row: 1, column: 0 }).input).toEqual({ kind: "value", value: "0008" });
    expect(workbook.readCell({ sheetId: detailId, row: 2, column: 0 }).input).toEqual({ kind: "value", value: "0009" });
    await workbook.undo("undo-pivot-detail");
    expect(workbook.worksheets()).toHaveLength(2);

    const changed = nextPreview(sdk);
    const rename = sdk.invoke({ toolName: "document_edit", operationId: "value-rows-rename", input: { operations: [
      { op: "setPivotTable", target, params: { ...layout, id, name: "回款指标" } }
    ] } });
    expect(sdk.decidePreview((await changed).id, "approved")).toBe(true);
    await expect(rename).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 0 } } });
    expect(workbook.pivotTables()[0]?.valuesAxis).toEqual(valuesAxis);
    await workbook.undo("undo-rename-value-rows");
    await workbook.undo("undo-value-rows");
    expect(workbook.pivotTables()).toHaveLength(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it.each([
  { units: ["years", "months"], message: "years, months", column: 2 },
  { units: ["days"], daysPerGroup: 7, message: "every 7 days", column: 1 }
])("reviews date grouping ($message) before publishing the native PivotTable", async ({ units, daysPerGroup, message, column }) => {
  const dates = [workbookDateSerial(2025, 11, 3, "1900"), workbookDateSerial(2026, 11, 9, "1900")];
  const rows = [["日期", "金额"], [dates[0]!, 110], [dates[1]!, 100]];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...original.sheets[0]!, cells: rows.flatMap((values, row) => values.map((value, column) => ({
      row, column, input: { kind: "value", value }
    }))), formats: dates.map((_, row) => ({ row: row + 1, column: 0, format: { numberFormat: "yyyy-mm-dd" } })) },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const source = { sheetId: sheet, range: "A1:B3" };
    const target = { sheetId: "summary", range: "A3" };
    const dateGroups = [{ field: 0, units, ...(daysPerGroup && { daysPerGroup }) }];
    const waiting = nextPreview(sdk);
    const response = sdk.invoke({ toolName: "document_edit", operationId: "calendar-pivot", input: { operations: [
      { op: "setPivotTable", target, params: { name: "每月回款", source, dateGroups, rowFields: [0], columnFields: [],
        filters: [], values: [{ field: 1, aggregate: "sum" }] } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain(`Date grouping for 日期 (${message}).`);
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await expect(response).resolves.toMatchObject({ value: { status: "committed", receipt: { pivotChangeCount: 1 } } });
    const result = await sdk.invoke({ toolName: "document_read", operationId: "calendar-report", input: { pivotTables: {} } });
    expect(result.value).toMatchObject({ pivotTables: [{ name: "每月回款", source, dateGroups, dateFields: [0], recordCount: 2 }] });
    expect(JSON.stringify(result.value)).not.toMatch(/"records"|"labels"|"cache"/u);
    expect(workbook.readCell({ sheetId: "summary", row: 3, column }).result).toEqual({ status: "value", value: 110 });
    expect(workbook.readCell({ sheetId: "summary", row: 4, column }).result).toEqual({ status: "value", value: 100 });
    await workbook.undo("undo-calendar-report");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(workbook.readCell({ sheetId: "summary", row: 3, column }).result).toEqual({ status: "value", value: null });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a numeric interval with an explicit zero bound before publishing the native PivotTable", async () => {
  const rows = [["Score", "Weight"], [-1, 10], [-0.5, 20], [0, 40], [1, 80]];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...original.sheets[0]!, cells: rows.flatMap((values, row) => values.map((value, column) => ({
      row, column, input: { kind: "value", value }
    }))) }, original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const source = { sheetId: sheet, range: "A1:B5" };
    const target = { sheetId: "summary", range: "A3" };
    const numberGroups = [{ field: 0, interval: 0.5, start: -1, end: 0 }];
    const waiting = nextPreview(sdk);
    const response = sdk.invoke({ toolName: "document_edit", operationId: "numeric-pivot", input: { operations: [
      { op: "setPivotTable", target, params: { name: "ScoreBands", source, numberGroups, rowFields: [0], columnFields: [],
        filters: [], values: [{ field: 1, aggregate: "sum" }] } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain("Number grouping for Score (every 0.5 from -1 through 0).");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await expect(response).resolves.toMatchObject({ value: { status: "committed", receipt: { pivotChangeCount: 1 } } });
    const result = await sdk.invoke({ toolName: "document_read", operationId: "numeric-report", input: { pivotTables: {} } });
    expect(result.value).toMatchObject({ pivotTables: [{ name: "ScoreBands", source, numberGroups, numberFields: [0, 1], recordCount: 4 }] });
    expect(JSON.stringify(result.value)).not.toMatch(/"records"|"labels"|"cache"/u);
    const address = { sheetId: "summary", row: 4, column: 1 };
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 60 });
    await workbook.undo("undo-numeric-report");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: null });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("publishes reviewed custom groups with typed membership and undoes the grouped report", async () => {
  const rows = [["City", "Amount"], ["Shenzhen", 15], ["Guangzhou", 20], ["Beijing", 45]];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...original.sheets[0]!, cells: rows.flatMap((values, row) => values.map((value, column) => ({
      row, column, input: { kind: "value", value }
    }))) }, original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const source = { sheetId: sheet, range: "A1:B4" };
    const target = { sheetId: "summary", range: "A3" };
    const memberGroups = [{ field: 0, caption: "Market", showMembers: false, groups: [{ name: "South", members: ["Shenzhen", "Guangzhou"] }] }];
    const waiting = nextPreview(sdk);
    const response = sdk.invoke({ toolName: "document_edit", operationId: "city-groups", input: { operations: [
      { op: "setPivotTable", target, params: { name: "Markets", source, memberGroups, rowFields: [0], columnFields: [],
        filters: [], values: [{ field: 1, aggregate: "sum" }] } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain("Custom grouping for Market (group totals. South with 2 members).");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await expect(response).resolves.toMatchObject({ value: { status: "committed", receipt: { pivotChangeCount: 1 } } });
    const result = await sdk.invoke({ toolName: "document_read", operationId: "market-report", input: { pivotTables: {} } });
    expect(result.value).toMatchObject({ pivotTables: [{ name: "Markets", memberGroups }] });
    expect(JSON.stringify(result.value)).not.toMatch(/"records"|"mapping"|"cache"/u);
    const cell = { sheetId: "summary", row: 3, column: 1 };
    expect(workbook.readCell(cell).result).toEqual({ status: "value", value: 35 });
    const pivot = workbook.pivotTables()[0]!;
    const parents = [{ caption: "Territory", groups: [{ name: "Mainland", members: ["Shenzhen", "Guangzhou", "Beijing"] }] }];
    const nested = [{ ...memberGroups[0]!, parents }];
    const staged = nextPreview(sdk);
    const nestedResponse = sdk.invoke({ toolName: "document_edit", operationId: "territory-group", input: { operations: [
      { op: "setPivotTable", target, params: { id: pivot.id, name: pivot.name, source, memberGroups: nested, rowFields: [0],
        columnFields: [], filters: [], subtotals: [{ field: 0, aggregate: "automatic" }], values: [{ field: 1, aggregate: "sum" }] } }
    ] } });
    const parentReview = await staged;
    expect(parentReview.candidateText).toContain("Territory (Mainland with 3 members)");
    expect(workbook.pivotTables()[0]!.memberGroups?.[0]?.parents).toBeUndefined();
    expect(sdk.decidePreview(parentReview.id, "approved")).toBe(true);
    await expect(nestedResponse).resolves.toMatchObject({ value: { status: "committed", receipt: { pivotChangeCount: 1 } } });
    const nestedReport = await sdk.invoke({ toolName: "document_read", operationId: "territory-report", input: { pivotTables: {} } });
    expect(nestedReport.value).toMatchObject({ pivotTables: [{ name: "Markets", memberGroups: nested }] });
    expect(workbook.readCell({ ...cell, column: 0 }).result).toMatchObject({ value: "Mainland" });
    await workbook.undo("undo-territories");
    expect(workbook.readCell(cell).result).toMatchObject({ value: 35 });
    await workbook.undo("undo-markets");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(workbook.readCell(cell).result).toEqual({ status: "value", value: null });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("previews, rejects and commits the workbook's shared replacement command", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const input = { operations: [{ op: "replaceMatchingCells", target: { sheetId: sheet, range: "B2:B4" },
    params: { query: "华东", replacement: "华中", wholeCell: true } }] };
  const address = { sheetId: sheet, row: 2, column: 1 };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "replace-help", input: { names: ["replaceMatchingCells"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "replaceMatchingCells", risk: "policy", effect: "write" }] });
    const beforeReject = nextPreview(sdk);
    const refused = sdk.invoke({ toolName: "document_edit", operationId: "replace-rejected", input });
    const reject = await beforeReject;
    expect(reject.candidateText).toContain("华中");
    expect(workbook.readCell(address).input).toMatchObject({ value: "华东" });
    expect(sdk.decidePreview(reject.id, "rejected")).toBe(true);
    await expect(refused).resolves.toMatchObject({ value: { status: "rejected" } });
    const beforeCommit = nextPreview(sdk);
    const edit = sdk.invoke({ toolName: "document_edit", operationId: "replace-approved", input });
    expect(sdk.decidePreview((await beforeCommit).id, "approved")).toBe(true);
    await expect(edit).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 2 } } });
    expect(workbook.findCells([parseWorkbookRange(sheet, "B2:B4")], { query: "华中" }).matches).toHaveLength(2);
    await workbook.undo("undo-ai-replace");
    expect(workbook.readCell(address).input).toMatchObject({ value: "华东" });
  } finally { sdk.destroy(); await workbook.close(); }
});

it.each([
  ["calendar groups", { kind: "values", values: [], blanks: false, dates: ["2026-01"] }],
  ["relative dates", { kind: "relativeDate", preset: "thisMonth" }]
] as const)("applies native %s and ranks through one reviewed workbook command", async (_mode, dateRule) => {
  const dates = [[1, 3, 220], [1, 16, 120], [2, 1, 230], [1, 20, "900"]] as const;
  const workbook = await openWorkbook({ ...original, sheets: [{ id: sheet, name: "到货", cells: dates.flatMap(([month, day, amount], index) => [
    { row: index + 1, column: 0, input: { kind: "value", value: workbookDateSerial(2026, month, day, "1900") } },
    { row: index + 1, column: 1, input: { kind: "value", value: amount } }
  ]), formats: dates.map((_, index) => ({ row: index + 1, column: 0, format: { numberFormat: "yyyy-mm-dd" } })) }] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const input = { operations: [{ op: "setWorksheetFilter", target: { sheetId: sheet, range: "A1:B5" }, params: { columns: [
    { column: "A", rule: dateRule },
    { column: "B", rule: { kind: "rank", order: "top", unit: "items", count: 2 } }
  ] } }] };
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date(2026, 0, 20, 12));
    const help = await sdk.invoke({ toolName: "document_help", operationId: "filter-date-help", input: { names: ["setWorksheetFilter"] } });
    expect(JSON.stringify(help.value)).toContain("thisWeek");
    for (const decision of ["rejected", "approved"] as const) {
      const pending = nextPreview(sdk);
      const result = sdk.invoke({ toolName: "document_edit", operationId: "calendar-rank-" + decision, input });
      const preview = await pending;
      expect(preview.candidateText).toContain('Filter "到货" A1:B5. This will hide 3 rows.');
      expect(workbook.revision).toBe(0);
      expect(workbook.autoFilter(sheet)).toBeNull();
      expect(sdk.decidePreview(preview.id, decision)).toBe(true);
      await expect(result).resolves.toMatchObject({ value: { status: decision === "approved" ? "committed" : "rejected" } });
    }
    expect(workbook.autoFilter(sheet)).toMatchObject({
      columns: [{ column: 0, rule: dateRule, ...(dateRule.kind === "relativeDate" && {
        dateWindow: { start: workbookDateSerial(2026, 1, 1, "1900"), end: workbookDateSerial(2026, 2, 1, "1900") }
      }) }, { column: 1, cutoff: 220 }],
      hiddenRows: [2, 3, 4]
    });
    await workbook.undo("undo-calendar-rank");
    expect(workbook.autoFilter(sheet)).toBeNull();
  } finally { vi.useRealTimers(); sdk.destroy(); await workbook.close(); }
});

it("reads cell colors and reviews native color filtering and sorting through the workbook tools", async () => {
  const workbook = await openWorkbook({ ...original, sheets: original.sheets.map(entry => entry.id === sheet ? {
    ...entry, formats: [
      { row: 2, column: 1, format: { background: "#F5B942" } },
      { row: 3, column: 1, format: { background: "#FFFFFF" } }
    ]
  } : entry) });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A1:B4" };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "filter-color-help", input: { names: ["setWorksheetFilter"] } });
    expect(JSON.stringify(help.value)).toContain("Use null for no fill");
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-filter-colors", input: {
      query: { op: "readRange", target, params: { includeFormat: true } }
    } });
    expect(read.value).toMatchObject({ cells: expect.arrayContaining([{ address: "B3", status: "value", value: "华东",
      format: { background: "#F5B942" } }]) });
    const pending = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "filter-by-fill", input: { operations: [
      { op: "setWorksheetFilter", target, params: { columns: [{ column: "B", rule: { kind: "color", source: "fill", colors: [null, "#F5B942"] } }] } }
    ] } });
    const review = await pending;
    expect(review.candidateText).toContain('Filter "订单" A1:B4. This will hide 1 row.');
    expect(workbook.autoFilter(sheet)).toBeNull();
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });
    expect(workbook.autoFilter(sheet)).toMatchObject({ hiddenRows: [3],
      columns: [{ column: 1, rule: { kind: "color", source: "fill", colors: [null, "#F5B942"] } }] });
    await workbook.undo("undo-color-filter");
    expect(workbook.autoFilter(sheet)).toBeNull();

    const sorting = nextPreview(sdk);
    const publication = sdk.invoke({ toolName: "document_edit", operationId: "sort-by-fill", input: { operations: [
      { op: "sortRows", target, params: { header: true, keys: [{ column: "B", source: "fill", color: "#F5B942", position: "first" }] } }
    ] } });
    const order = await sorting;
    expect(order.candidateText).toContain('Sort rows in "订单" A2:B4.');
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 0 }).input).toMatchObject({ value: "0007" });
    expect(sdk.decidePreview(order.id, "approved")).toBe(true);
    await expect(publication).resolves.toMatchObject({ value: { status: "committed" } });
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 0 }).input).toMatchObject({ value: "0008" });
    expect(workbook.readFormat({ sheetId: sheet, row: 1, column: 1 }).background).toBe("#F5B942");
    await workbook.undo("undo-color-sort");
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 0 }).input).toMatchObject({ value: "0007" });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads conditional colors from the calculated AI draft and applies the same filter under review", async () => {
  const fill = "#FEC8CE";
  const threshold = { sheetId: "summary", row: 0, column: 1 };
  const workbook = await openWorkbook({ ...original, sheets: original.sheets.map(entry => entry.id === sheet
    ? { ...entry, conditionalFormats: [{ id: "threshold", ranges: [parseWorkbookRange(sheet, "B2:B4")],
      predicate: { kind: "formula", formula: "=$C2>'汇总'!$B$1" }, style: { background: fill }, stopIfTrue: false }] }
    : { ...entry, cells: [...entry.cells, { row: threshold.row, column: threshold.column, input: { kind: "value", value: 200 } }] }) },
  { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval",
    selection: () => parseWorkbookRange(sheet, "A1:C4") });
  const { id: requestId } = sdk.captureRequest();
  const read = { toolName: "document_read", requestId, input: { range: "B3" } };
  try {
    expect((await sdk.invoke({ ...read, operationId: "before-threshold" })).value)
      .toMatchObject({ cells: [{ address: "B3", conditionalColors: { fill } }] });
    await expect(sdk.invoke({ toolName: "document_edit", requestId, operationId: "threshold-change", input: { operations: [
      { op: "setCells", target: { sheetId: "summary", range: "B1" }, params: { value: 500 } }
    ] } })).resolves.toMatchObject({ value: { status: "staged" } });
    const after = await sdk.invoke({ ...read, operationId: "draft-threshold" });
    expect(after.value).toMatchObject({ status: "staged", cells: [{ address: "B3", value: "华东", format: {} }] });
    expect(after.summary).not.toContain("conditionalColors");
    expect((await sdk.invoke({ ...read, operationId: "still-colored", input: { range: "B2" } })).value)
      .toMatchObject({ cells: [{ conditionalColors: { fill } }] });
    await expect(sdk.invoke({ toolName: "document_edit", requestId, operationId: "draft-color-filter", input: { operations: [
      { op: "setWorksheetFilter", target: { sheetId: sheet, range: "A1:C4" },
        params: { columns: [{ column: "B", rule: { kind: "color", source: "fill", color: fill } }] } }
    ] } })).resolves.toMatchObject({ value: { status: "staged" } });
    const opening = nextPreview(sdk);
    const finish = sdk.finishRequest!(requestId, new AbortController().signal);
    const preview = await opening;
    expect(preview.candidateText).toContain('Filter "订单" A1:C4. This will hide 2 rows.');
    expect(workbook.autoFilter(sheet)).toBeNull();
    expect(workbook.readCell(threshold).result).toEqual({ status: "value", value: 200 });
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await finish;
    expect(workbook.filteredRows(sheet)).toEqual([2, 3]);
    expect(workbook.readCell(threshold).result).toEqual({ status: "value", value: 500 });
    await workbook.undo("undo-staged-color");
    expect(workbook.autoFilter(sheet)).toBeNull();
    expect(workbook.readDataColor({ sheetId: sheet, row: 2, column: 1 }, "fill")).toBe(fill);
  } finally { sdk.releaseRequest(requestId); sdk.destroy(); await workbook.close(); }
});

it("discovers and reviews filtering and sorting through the same workbook tools", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "data-help", input: {
      names: ["setWorksheetFilter", "reapplyWorksheetFilter", "clearWorksheetFilter", "removeWorksheetFilter", "sortRows"]
    } });
    expect(help.value).toMatchObject({ entries: [
      { name: "setWorksheetFilter" }, { name: "reapplyWorksheetFilter" }, { name: "clearWorksheetFilter" },
      { name: "removeWorksheetFilter" }, { name: "sortRows", effect: "write" }
    ] });
    const pending = nextPreview(sdk);
    const proposed = sdk.invoke({ toolName: "document_edit", operationId: "filter-rows", input: { operations: [
      { op: "setWorksheetFilter", target: { sheetId: sheet, range: "A1:C4" }, params: {
        columns: [{ column: "B", rule: { kind: "values", values: ["华东"], blanks: false } }]
      } }
    ] } });
    const preview = await pending;
    expect(preview.candidateText).toContain('Filter "订单" A1:C4. This will hide 1 row.');
    expect(workbook.autoFilter(sheet)).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await proposed).value).toMatchObject({ receipt: { revision: 1, changedCells: 0, filterEffects: [{ after: { hiddenRows: 1 } }] } });
    const result = await sdk.invoke({ toolName: "document_read", operationId: "filter-state", input: {} });
    expect(result.value).toMatchObject({ sheets: [
      { sheetId: sheet, autoFilter: { range: "A1:C4", hiddenRows: 1 } }, { sheetId: "summary" }
    ] });
    await workbook.undo("remove-ai-filter");
    expect(workbook.autoFilter(sheet)).toBeNull();

    const sortRange = parseWorkbookRange(sheet, "A1:D4");
    const firstOrder = { sheetId: sheet, row: 1, column: 0 };
    const pendingSort = nextPreview(sdk);
    const sorted = sdk.invoke({ toolName: "document_edit", operationId: "sort-order-amounts", input: { operations: [
      { op: "sortRows", target: { sheetId: sheet, range: "A1:D4" }, params: { header: true, keys: [{ column: "C", direction: "asc" }] } }
    ] } });
    const sortPreview = await pendingSort;
    expect(sortPreview.candidateText).toContain('Sort rows in "订单" A2:D4');
    expect(workbook.readCell(firstOrder).input).toMatchObject({ value: "0007" });
    expect(sdk.decidePreview(sortPreview.id, "approved")).toBe(true);
    expect((await sorted).value).toMatchObject({ status: "committed", receipt: {
      sortedRanges: [{ ...sortRange, startRow: 1 }]
    } });
    expect(workbook.readCell(firstOrder).input).toMatchObject({ value: "0009" });
    await workbook.undo("undo-ai-sort");
    expect(workbook.readCell(firstOrder).input).toMatchObject({ value: "0007" });
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews an expanded worksheet filter and exposes its new range before reapplication", async () => {
  const target = { sheetId: sheet, range: "A1:D3" };
  const range = parseWorkbookRange(sheet, target.range);
  const orderSheet = { ...original.sheets[0]!, autoFilter: { range,
    columns: [{ column: 1, rule: { kind: "values" as const, values: ["华东"], blanks: false } }], hiddenRows: [1] } };
  const book = await openWorkbook({ ...original, sheets: [orderSheet, original.sheets[1]!] });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  try {
    expect(sdk.tools().find(tool => tool.name === "document_edit")?.description).toContain("use setWorksheetFilterFollow");
    const help = await sdk.invoke({ toolName: "document_help", operationId: "worksheet-filter-scope", input: { names: ["setWorksheetFilter", "setWorksheetFilterFollow"] } });
    expect(help.value).toMatchObject({ entries: [
      { name: "setWorksheetFilter", description: expect.stringContaining("An empty columns list clears every criterion.") },
      { name: "setWorksheetFilterFollow", effect: "write", description: expect.stringContaining("Keeps all column criteria and the last applied hidden rows.") }
    ] });
    const pending = nextPreview(sdk);
    const edit = sdk.invoke({ toolName: "document_edit", operationId: "filter-follow-more", input: { operations: [
      { op: "setWorksheetFilterFollow", target, params: { followUsedRows: true } }
    ] } });
    const review = await pending;
    expect(review.candidateText).toContain('Filter "订单" A1:D4 and include later used rows.');
    expect(book.autoFilter(sheet)).toMatchObject({ range, hiddenRows: [1] });
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(edit).resolves.toMatchObject({ value: { status: "committed" } });
    const directory = await sdk.invoke({ toolName: "document_read", operationId: "follow-scope-directory", input: {} });
    expect(directory.value).toMatchObject({ sheets: [
      { sheetId: sheet, autoFilter: { range: "A1:D4", followUsedRows: true, hiddenRows: 1 } }, { sheetId: "summary" }
    ] });
    await book.undo("restore-fixed-filter");
    expect(book.autoFilter(sheet)).toEqual(orderSheet.autoFilter);
  } finally { sdk.destroy(); await book.close(); }
});

it("reviews the physical columns being sorted by worksheet row keys and preserves them on rejection", async () => {
  const target = { sheetId: sheet, range: "D2:F3" };
  const workbook = await openWorkbook({ ...original, sheets: [{ id: sheet, name: "期间", cells: [
    ["Beta", "Gamma", "Alpha"], [2, 1, 3]
  ].flatMap((values, row) => values.map((value, column) => ({ row: row + 1, column: column + 3, input: { kind: "value", value } }))) }] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const range = parseWorkbookRange(sheet, target.range);
  const before = { kind: "value", value: "Beta" };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "horizontal-sort-help", input: { names: ["sortColumns"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "sortColumns", effect: "write" }] });
    for (const decision of ["rejected", "approved"] as const) {
      const pending = nextPreview(sdk);
      const result = sdk.invoke({ toolName: "document_edit", operationId: "column-sort-" + decision, input: { operations: [
        { op: "sortColumns", target, params: { keys: [{ row: 3, direction: "asc" }] } }
      ] } });
      const preview = await pending;
      expect(preview.candidateText).toContain('Sort columns from left to right in "期间" D2:F3');
      expect(preview.candidateDocument).toMatchObject({ sortedColumnRanges: [range] });
      expect(workbook.readCell({ sheetId: sheet, row: 1, column: 3 }).input).toEqual(before);
      expect(sdk.decidePreview(preview.id, decision)).toBe(true);
      expect((await result).value).toMatchObject(decision === "approved"
        ? { status: "committed", receipt: { sortedColumnRanges: [range] } } : { status: "rejected" });
    }
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 3 }).input).toEqual({ kind: "value", value: "Gamma" });
    await workbook.undo("undo-horizontal-ai-edit");
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 3 }).input).toEqual(before);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews saved criteria without cell moves and reapplies the directory target after the data changes", async () => {
  const workbook = await openWorkbook({ ...original, sheets: [original.sheets[0]!] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A2:D4" };
  const sorts = [{ scope: "worksheet", target, axis: "row", caseSensitive: false, keys: [{ column: "C", direction: "desc" }] }];
  try {
    for (const decision of ["rejected", "approved"] as const) {
      const pending = nextPreview(sdk);
      const commit = sdk.invoke({ toolName: "document_edit", operationId: "save-criteria-" + decision, input: { operations: [
        { op: "sortRows", target: { ...target, range: "A1:D4" }, params: { header: true, keys: sorts[0]!.keys } }
      ] } });
      const preview = await pending;
      expect(preview.candidateText).toContain('Save the worksheet row sort for "订单" A2:D4 by column C descending.');
      expect(preview.candidateDocument).toMatchObject({ sortChanges: [{ before: null, after: sorts[0] }] });
      expect(workbook.revision).toBe(0);
      expect(sdk.decidePreview(preview.id, decision)).toBe(true);
      expect((await commit).value).toMatchObject(decision === "approved"
        ? { status: "committed", receipt: { changedCells: 0, revision: 1, sortChangeCount: 1 } } : { status: "rejected" });
    }
    await workbook.commit(workbook.prepare({ operationId: "amend-amount", baseRevision: 1, commands: [
      { name: "setCells", target: parseWorkbookRange(sheet, "C4"), params: { value: 1100 } }
    ] }).id);
    const directory = await sdk.invoke({ toolName: "document_read", operationId: "read-criteria", input: {} });
    expect(directory.value).toMatchObject({ sheets: [{ sorts }] });
    const help = await sdk.invoke({ toolName: "document_help", operationId: "reapply-help", input: { names: ["reapplyWorksheetSort"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "reapplyWorksheetSort", effect: "write" }] });
    const pending = nextPreview(sdk);
    const commit = sdk.invoke({ toolName: "document_edit", operationId: "apply-saved-criteria", input: { operations: [
      { op: "reapplyWorksheetSort", target, params: { scope: "worksheet" } }
    ] } });
    const preview = await pending;
    expect(preview.candidateText).toContain('Sort rows in "订单" A2:D4.');
    expect(workbook.revision).toBe(2);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await commit).value).toMatchObject({ status: "committed", receipt: { sortedRanges: [parseWorkbookRange(sheet, target.range)] } });
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 0 }).input).toMatchObject({ value: "0009" });
    await workbook.undo("undo-reapplication");
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 0 }).input).toMatchObject({ value: "0007" });
    expect(workbook.snapshot().sheets[0]?.sorts?.worksheet?.keys).toEqual(sorts[0]!.keys);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("discovers the worksheet commands and reviews removing an empty sheet before publishing a directory change", async () => {
  const workbook = await openWorkbook({ ...original, sheets: original.sheets.map(sheet => ({ ...sheet, cells: [] })) });
  const sdk = createQuireAiWorkbookSdk(workbook);
  const input = { operations: [{ op: "deleteWorksheet", target: { sheetId: "summary", range: "A1" }, params: {} }] };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "sheet-help", input: {
      names: ["addWorksheet", "duplicateWorksheet", "renameWorksheet", "moveWorksheet", "deleteWorksheet"]
    } });
    expect(help.value).toMatchObject({ entries: [
      { name: "addWorksheet" }, { name: "duplicateWorksheet" }, { name: "renameWorksheet" }, { name: "moveWorksheet" },
      { name: "deleteWorksheet", effect: "write" }
    ] });
    for (const decision of ["rejected", "approved"] as const) {
      const pending = nextPreview(sdk);
      const execution = sdk.invoke({ toolName: "document_edit", operationId: decision, input });
      const preview = await pending;
      expect(preview.candidateText).toContain('Delete worksheet "汇总".');
      expect(workbook.worksheets().map(sheet => sheet.name)).toEqual(["订单", "汇总"]);
      expect(sdk.decidePreview(preview.id, decision)).toBe(true);
      const result = await execution;
      if (decision === "rejected") {
        expect(result.value).toMatchObject({ status: "rejected" });
        expect(workbook.revision).toBe(0);
      } else {
        expect(result.value).toMatchObject({ status: "committed", receipt: {
          revision: 1, changedCells: 0, worksheetChanges: [{ sheetId: "summary", before: { name: "汇总" }, after: null }]
        } });
        expect(result.summary).toContain("1 worksheet operation");
        expect(workbook.worksheets().map(sheet => sheet.name)).toEqual(["订单"]);
      }
    }
    await workbook.undo("undo-ai-delete");
    expect(workbook.worksheets().map(sheet => sheet.name)).toEqual(["订单", "汇总"]);
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews worksheet visibility through the shared command and reads the committed directory flag", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "visibility-help", input: { names: ["setWorksheetVisibility"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "setWorksheetVisibility", effect: "write" }] });
    const pending = nextPreview(sdk);
    const editing = sdk.invoke({ toolName: "document_edit", operationId: "hide-orders", input: { operations: [{
      op: "setWorksheetVisibility", target: { sheetId: sheet, range: "A1" }, params: { visibility: "hidden" }
    }] } });
    const preview = await pending;
    expect(preview.candidateText).toContain('Hide worksheet "订单".');
    expect(workbook.worksheets()[0]?.visibility).toBeUndefined();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await editing).value).toMatchObject({ status: "committed", receipt: { changedCells: 0,
      worksheetChanges: [{ sheetId: sheet, after: { visibility: "hidden" } }] } });
    const directory = await sdk.invoke({ toolName: "document_read", operationId: "directory-after-hide", input: { directory: {} } });
    expect(directory.value).toMatchObject({ sheets: [{ sheetId: sheet, visibility: "hidden" }, { sheetId: "summary" }] });
    await workbook.undo("undo-hide");
    expect(workbook.worksheets()[0]?.visibility).toBeUndefined();
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 0 }).input).toMatchObject({ value: "0007" });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads and reviews the worksheet tab color without changing cells", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "tab-color-help", input: { names: ["setWorksheetTabColor"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "setWorksheetTabColor", effect: "write" }] });
    const pending = nextPreview(sdk);
    const editing = sdk.invoke({ toolName: "document_edit", operationId: "color-orders-tab", input: { operations: [{
      op: "setWorksheetTabColor", target: { sheetId: sheet, range: "A1" }, params: { color: "#3E63DD" }
    }] } });
    const preview = await pending;
    expect(preview.candidateText).toContain('Set the tab color of "订单" to #3E63DD.');
    expect(workbook.worksheets()[0]?.tabColor).toBeUndefined();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await editing).value).toMatchObject({ status: "committed", receipt: { changedCells: 0,
      worksheetChanges: [{ sheetId: sheet, after: { tabColor: "#3E63DD" } }] } });
    const directory = await sdk.invoke({ toolName: "document_read", operationId: "colored-directory", input: { directory: {} } });
    expect(directory.value).toMatchObject({ sheets: [{ sheetId: sheet, tabColor: "#3E63DD" }, { sheetId: "summary" }] });
    await workbook.undo("undo-tab-color");
    expect(workbook.worksheets()[0]?.tabColor).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("uses Classic's three tools for native formula fill and paged queries over one workbook", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const summary = { sheetId: "summary", row: 0, column: 0 };
  let selection = parseWorkbookRange(sheet, "E2:E4");
  const sdk = createQuireAiWorkbookSdk(workbook, { selection: () => selection });
  try {
    expect(sdk.tools().map(tool => tool.name)).toEqual(["document_read", "document_edit", "document_help"]);
    const { id } = sdk.captureRequest();
    selection = parseWorkbookRange("summary", "A1");
    const selected = await sdk.invoke({ toolName: "document_read", requestId: id, operationId: "selected", input: { selection: {} } });
    expect(selected.value).toMatchObject({ source: { sheetId: sheet, range: "E2:E4" } });
    const { ref } = selected.value as { ref: string };
    const help = await sdk.invoke({ toolName: "document_help", requestId: id, operationId: "help",
      input: { names: ["fillFormula", "slice"] } });
    expect(help.value).toMatchObject({ entries: [
      { name: "fillFormula", effect: "write", params: { required: ["anchor", "formula"] } },
      { name: "slice", effect: "read", params: { required: ["columns"] } }
    ] });
    const edit = await sdk.invoke({ toolName: "document_edit", requestId: id, operationId: "ai-formulas", input: {
      operations: [{ op: "fillFormula", target: { ref }, params: { anchor: "E2", formula: "=C2-D2" } }]
    } });
    expect(edit.value).toMatchObject({ status: "committed", receipt: { changedCells: 3, revision: 1 } });
    expect(sdk.getOperation("ai-formulas")).toMatchObject({ committed: true, receipts: [{ documentRevision: "1" }] });
    expect(workbook.readCell(summary).result).toMatchObject({ value: 170 });
    sdk.releaseRequest(id);
    const target = { sheetId: sheet, range: "A2:E4" };
    const queried = sdk.captureRequest();
    const where = [{ column: "B", op: "eq", value: "华东" }, { column: "E", op: "gt", value: 0 }];
    const read = { toolName: "document_read", requestId: queried.id };
    const sliced = await sdk.invoke({ ...read, operationId: "slice", input: { query: {
      op: "slice", target, params: { where, columns: ["A", "E"], limit: 1 }
    } } });
    expect(sliced.value).toMatchObject({ matchedRows: 2, nextOffset: 1, rows: [{ row: 3, cells: [{ value: "0008" }, { value: 50 }] }] });
    const aggregated = await sdk.invoke({ ...read, operationId: "sum", input: { query: {
      op: "aggregate", target, params: { where, column: "E", op: "sum" }
    } } });
    expect(aggregated.value).toMatchObject({ matchedRows: 2, numericCount: 2, value: 170 });
    const manual = workbook.prepare({ operationId: "manual", baseRevision: 1, commands: [
      { name: "setCells", target: parseWorkbookRange(sheet, "D3"), params: { cells: [[{ kind: "value", value: 250 }]] } }
    ] });
    await workbook.commit(manual.id);
    expect(workbook.readCell(summary).result).toMatchObject({ value: 120 });
    await expect(sdk.invoke({ ...read, operationId: "old-read", input: {} })).rejects.toMatchObject({ code: "stale-revision" });
    await workbook.undo("undo-manual");
    expect(workbook.readCell(summary).result).toMatchObject({ value: 170 });
    await workbook.undo("undo-ai");
    expect(workbook.readCell(summary).result).toMatchObject({ value: 0 });
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews and applies native range formatting through the same workbook command", async () => {
  const workbook = await openWorkbook(original);
  const range = parseWorkbookRange(sheet, "B2:B3");
  const sdk = createQuireAiWorkbookSdk(workbook, { selection: () => range, authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "text-fit-help", input: { names: ["setCellFormat"] } });
    expect(JSON.stringify(help.value)).toContain("shrinkToFit");
    expect(JSON.stringify(help.value)).toContain("indent");
    const { id } = sdk.captureRequest();
    const pending = nextPreview(sdk);
    const execution = sdk.invoke({ toolName: "document_edit", requestId: id, operationId: "color-orders", input: {
      operations: [{ op: "setCellFormat", target: { sheetId: sheet, range: "B2:B3" }, params: {
        bold: true, background: "#DDF4E8", shrinkToFit: true, horizontal: "right", indent: 2
      } }]
    } });
    const candidate = await pending;
    expect(candidate.candidateText).toContain('"background":"#DDF4E8"');
    expect(candidate.candidateText).toContain('"shrinkToFit":true');
    expect(candidate.candidateText).toContain('"indent":2');
    expect(workbook.readFormat({ sheetId: sheet, row: 1, column: 1 })).toEqual({});
    expect(sdk.decidePreview(candidate.id, "approved")).toBe(true);
    expect((await execution).value).toMatchObject({ status: "committed", receipt: { changedCells: 2 } });
    const { id: readId } = sdk.captureRequest();
    const result = await sdk.invoke({ toolName: "document_read", requestId: readId, operationId: "inspect-format", input: {
      selection: { includeFormat: true }
    } });
    expect(result.value).toMatchObject({ cells: [
      { address: "B2", value: "华南", format: { bold: true, background: "#DDF4E8", shrinkToFit: true, horizontal: "right", indent: 2 } },
      { address: "B3", value: "华东", format: { bold: true, background: "#DDF4E8", shrinkToFit: true, horizontal: "right", indent: 2 } }
    ] });
    await workbook.undo("undo-format");
    expect(workbook.readFormat({ sheetId: sheet, row: 1, column: 1 })).toEqual({});
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("discovers and reviews a geometric border change through the common workbook commands", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const first = { sheetId: sheet, row: 0, column: 0 };
  const center = { sheetId: sheet, row: 1, column: 1 };
  const border = { stroke: "dashed", color: "#3E63DD" };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "border-help",
      input: { names: ["setRangeBorders"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "setRangeBorders", effect: "write" }] });
    const waiting = nextPreview(sdk);
    const writing = sdk.invoke({ toolName: "document_edit", operationId: "range-border", input: { operations: [{
      op: "setRangeBorders", target: { sheetId: sheet, range: "A1:C3" }, params: { placement: "outside", border }
    }] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain("#3E63DD");
    expect(workbook.readFormat(first).borders).toBeUndefined();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await expect(writing).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 8 } } });
    expect(workbook.readFormat(first).borders).toEqual({ top: border, left: border });
    expect(workbook.readFormat(center).borders).toBeUndefined();
    await workbook.undo("undo border");
    expect(workbook.readFormat(first).borders).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a hyperlink independently of the existing cell value", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const cell = { sheetId: sheet, row: 1, column: 2 };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "hyperlink-help",
      input: { names: ["setCellHyperlink", "removeCellHyperlink"] } });
    expect(help.value).toMatchObject({ entries: expect.arrayContaining([
      expect.objectContaining({ name: "setCellHyperlink", effect: "write" }),
      expect.objectContaining({ name: "removeCellHyperlink", effect: "write" })
    ]) });
    const pending = nextPreview(sdk);
    const write = sdk.invoke({ toolName: "document_edit", operationId: "sheet-link", input: { operations: [{
      op: "setCellHyperlink", target: { sheetId: sheet, range: "C2" },
      params: { target: { kind: "worksheet", sheetId: "summary", range: "B2" } }
    }] } });
    const preview = await pending;
    expect(preview.candidateText).toContain("汇总!B2");
    expect(workbook.revision).toBe(0);
    expect(workbook.readHyperlink(cell)).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await write).value).toMatchObject({ status: "committed", receipt: { changedCells: 1 } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-link", input: { query: {
      op: "readRange", target: { sheetId: sheet, range: "C2" }
    } } });
    expect(read.value).toMatchObject({ cells: [{
      value: 1000, hyperlink: { target: { kind: "worksheet", sheetId: "summary", range: "B2" } }
    }] });
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: 1000 });
    await workbook.undo("undo-ai-link");
    expect(workbook.readHyperlink(cell)).toBeNull();
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: 1000 });
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("resolves a named hyperlink by catalog ID and reviews the scoped destination", async () => {
  const definition = { id: "summary-totals", name: "结算范围", scopeSheetId: "summary",
    target: { kind: "range" as const, range: parseWorkbookRange("summary", "B2:B4") } };
  const workbook = await openWorkbook({ ...original, definedNames: [definition] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const cell = { sheetId: sheet, row: 1, column: 2 };
  try {
    const names = await sdk.invoke({ toolName: "document_read", operationId: "names-for-link", input: { definedNames: {} } });
    expect(names.value).toMatchObject({ definedNames: [{ id: definition.id, name: definition.name }] });
    const pending = nextPreview(sdk);
    const target = { kind: "definedName", nameId: definition.id };
    const edit = sdk.invoke({ toolName: "document_edit", operationId: "link-to-name", input: { operations: [{
      op: "setCellHyperlink", target: { sheetId: sheet, range: "C2" }, params: { target }
    }] } });
    const preview = await pending;
    expect(preview.candidateText).toContain("结算范围");
    expect(preview.candidateText).toContain("汇总");
    expect(workbook.readHyperlink(cell)).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await edit).value).toMatchObject({ status: "committed" });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-named-link", input: { query: {
      op: "readRange", target: { sheetId: sheet, range: "C2" }
    } } });
    expect(read.value).toMatchObject({ cells: [{ value: 1000, hyperlink: { target } }] });
    await workbook.undo("undo-named-link");
    expect(workbook.readHyperlink(cell)).toBeNull();
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("uses the three workbook tools to describe, review and read a character edit", async () => {
  const workbook = await openWorkbook(original);
  const range = parseWorkbookRange(sheet, "B2");
  const sdk = createQuireAiWorkbookSdk(workbook, { selection: () => range, authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "text-help", input: { names: ["formatCellText"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "formatCellText", effect: "write" }] });
    const { id } = sdk.captureRequest();
    const pending = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", requestId: id, operationId: "color-one-character", input: {
      operations: [{ op: "formatCellText", target: { sheetId: sheet, range: "B2" }, params: { start: 1, end: 2, style: { color: "#345678" } } }]
    } });
    const preview = await pending;
    expect(preview.candidateText).toContain("#345678");
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await result).value).toMatchObject({ status: "committed" });
    const { id: readId } = sdk.captureRequest();
    const read = await sdk.invoke({ toolName: "document_read", requestId: readId, operationId: "read-one-character", input: { selection: {} } });
    expect(read.value).toMatchObject({ cells: [{ address: "B2", value: "华南", textRuns: [
      { start: 1, end: 2, style: { color: "#345678" } }
    ] }] });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("discovers, reviews and publishes reference-bound charts through the three workbook tools", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "chart-help", input: { names: ["createChart", "updateChart", "deleteChart"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "createChart" }, { name: "updateChart" }, { name: "deleteChart" }] });
    const request = sdk.captureRequest();
    const pending = nextPreview(sdk);
    const execution = sdk.invoke({ toolName: "document_edit", requestId: request.id, operationId: "chart-operation", input: {
      operations: [{
        op: "createChart", target: { sheetId: sheet, range: "C1:D4" },
        params: { type: "column", title: "订单和回款", dataLayout: { headers: true, categories: false } }
      }]
    } });
    const candidate = await pending;
    expect(candidate.candidateText).toContain("Insert column chart");
    expect(candidate.candidateText).toContain("C2:C4");
    expect(workbook.charts()).toEqual([]);
    expect(sdk.decidePreview(candidate.id, "approved")).toBe(true);
    await expect(execution).resolves.toMatchObject({ value: { status: "committed", receipt: { changedCells: 0, chartChanges: expect.any(Array) } } });
    const active = sdk.captureRequest();
    const detail = await sdk.invoke({ toolName: "document_read", requestId: active.id, operationId: "chart-directory", input: { charts: { sheetId: sheet } } });
    expect(detail.value).toMatchObject({ chartCount: 1, charts: [{
      id: workbook.charts()[0]!.id, title: "订单和回款", binding: { series: [
        { nameCell: { sheetId: sheet, range: "C1" }, values: { sheetId: sheet, range: "C2:C4" } },
        { nameCell: { sheetId: sheet, range: "D1" }, values: { sheetId: sheet, range: "D2:D4" } }
      ] }
    }] });
    await workbook.undo("undo-ai-chart");
    expect(workbook.charts()).toEqual([]);
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("reads merged geometry and reviews both a layout-only merge and destructive joined content", async () => {
  const workbook = await openWorkbook(original);
  let mode: "request-approval" | "full-access" = "request-approval";
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => mode });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "merge-help",
      input: { names: ["mergeCells", "unmergeCells", "mergedRanges"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "mergeCells" }, { name: "unmergeCells" }, { name: "mergedRanges" }] });
    const pending = nextPreview(sdk);
    const execution = sdk.invoke({ toolName: "document_edit", operationId: "merge-empty", input: {
      operations: [{ op: "mergeCells", target: { sheetId: sheet, range: "A9:C9" }, params: {} }]
    } });
    const candidate = await pending;
    expect(candidate.candidateText).toContain("A9:C9");
    expect(candidate.candidateText).toContain("0 changed cells");
    expect(sdk.decidePreview(candidate.id, "approved")).toBe(true);
    await expect(execution).resolves.toMatchObject({ value: { status: "committed",
      receipt: { changedCells: 0, mergeChanges: { addedCount: 1 } } } });
    const detail = await sdk.invoke({ toolName: "document_read", operationId: "read-merge", input: {
      query: { op: "mergedRanges", target: { sheetId: sheet, range: "B9" } }
    } });
    expect(detail.value).toMatchObject({ mergeCount: 1, merges: [{ sheetId: sheet, range: "A9:C9", anchor: "A9" }] });

    mode = "full-access";
    const destructive = nextPreview(sdk);
    const join = sdk.invoke({ toolName: "document_edit", operationId: "join-content", input: {
      operations: [{ op: "mergeCells", target: { sheetId: sheet, range: "A2:C2" }, params: { mode: "join", clearCovered: true } }]
    } });
    const review = await destructive;
    expect(review.candidateText).toContain("Clear 2 stored inputs.");
    expect(sdk.decidePreview(review.id, "rejected")).toBe(true);
    await expect(join).resolves.toMatchObject({ value: { status: "rejected" } });
    expect(workbook.mergedRanges(sheet)).toHaveLength(1);
    await workbook.undo("undo-merged-layout");
    expect(workbook.mergedRanges(sheet)).toHaveLength(0);
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("discovers installed commands and honours approval, rejection and read-only mode", async () => {
  const stamp = defineWorkbookCommand({
    description: "Write a custom status label in the first cell of the range.",
    params: Type.Object({ status: Type.String() }, { additionalProperties: false }),
    run({ target, set }, { status }) { set(target.startRow, target.startColumn, { kind: "value", value: status }); }
  });
  let writable = true;
  const workbook = await openWorkbook(original, { isEditable: () => writable, commands: { stamp } });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A1" };
  const input = { operations: [{ op: "stamp", target, params: { status: "Checked" } }] };
  try {
    expect(sdk.tools().find(tool => tool.name === "document_edit")?.description).toContain("stamp");
    const help = await sdk.invoke({ toolName: "document_help", operationId: "look-up", input: { names: ["stamp", "fillFormula"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "stamp" }], unknown: ["fillFormula"] });
    const denied = nextPreview(sdk);
    const refused = sdk.invoke({ toolName: "document_edit", operationId: "refused", input });
    const preview = await denied;
    expect(preview.candidateText).toContain("Checked");
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "rejected")).toBe(true);
    await expect(refused).resolves.toMatchObject({ value: { status: "rejected" } });
    expect(sdk.getOperation("refused")?.committed).toBe(false);

    const outdated = nextPreview(sdk);
    const blocked = sdk.invoke({ toolName: "document_edit", operationId: "outdated", input });
    const outdatedId = (await outdated).id;
    const manual = workbook.prepare({ operationId: "other-user", baseRevision: 0, commands: [
      { name: "setCells", target: parseWorkbookRange(sheet, "A1"), params: { cells: [[{ kind: "value", value: "User edit" }]] } }
    ] });
    await workbook.commit(manual.id);
    expect(sdk.decidePreview(outdatedId, "approved")).toBe(true);
    await expect(blocked).rejects.toMatchObject({ code: "stale-revision" });
    expect(workbook.readCell({ sheetId: sheet, row: 0, column: 0 }).result).toMatchObject({ value: "User edit" });

    const pending = nextPreview(sdk);
    const approved = sdk.invoke({ toolName: "document_edit", operationId: "approved", input });
    expect(sdk.decidePreview((await pending).id, "approved")).toBe(true);
    await expect(approved).resolves.toMatchObject({ value: { receipt: { changedCells: 1 } } });
    expect(workbook.revision).toBe(2);
    writable = false;
    expect(sdk.tools().map(tool => tool.name)).toEqual(["document_read", "document_help"]);
  } finally {
    await workbook.close();
  }
});

it("reviews empty structural deletes and publishes their revision through the same tool", async () => {
  const workbook = await openWorkbook({ ...original, sheets: [original.sheets[0]!] });
  const sdk = createQuireAiWorkbookSdk(workbook);
  const input = { operations: [{ op: "deleteRows", target: { sheetId: sheet, range: "A8:A9" }, params: {} }] };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "axis-help", input: { names: ["insertRows", "deleteRows"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "insertRows", effect: "write" }, { name: "deleteRows", effect: "write" }] });
    const rejected = nextPreview(sdk);
    const refusal = sdk.invoke({ toolName: "document_edit", operationId: "reject-delete", input });
    expect((await rejected).candidateText).toContain("Delete rows 8–9 on 订单.");
    expect(sdk.decidePreview((await rejected).id, "rejected")).toBe(true);
    expect((await refusal).value).toMatchObject({ status: "rejected" });
    expect(workbook.revision).toBe(0);
    const approved = nextPreview(sdk);
    const edit = sdk.invoke({ toolName: "document_edit", operationId: "approve-delete", input });
    expect(sdk.decidePreview((await approved).id, "approved")).toBe(true);
    expect((await edit).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, revision: 1, axisSplices: [{ count: 2 }] } });
    expect(sdk.getOperation("approve-delete")?.committed).toBe(true);
    await workbook.undo("undo-delete");
    expect(workbook.snapshot().axisSplices).toBeUndefined();
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews copied rows with their source and destination and keeps native style records in the workbook", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation, appearance: { styles: [{}, { background: "#DBEFAB" }],
    sheets: new Map([[sheet, { showGridlines: true, rows: new Map(), columns: [], merges: [], cellStyles: { 1: { 6: 1 } } }]]) } });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const input = { operations: [{ op: "insertCopiedRows", target: { sheetId: sheet, range: "A4" },
    params: { source: { range: "2:3" } } }] };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "copy-help", input: { names: ["insertCopiedRows", "insertCopiedColumns"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "insertCopiedRows", effect: "write" }, { name: "insertCopiedColumns", effect: "write" }] });
    const rejection = nextPreview(sdk);
    const declined = sdk.invoke({ toolName: "document_edit", operationId: "copy-reject", input });
    const rejected = await rejection;
    expect(rejected.candidateText).toContain("Copy rows 2–3 from 订单 and insert before row 4 on 订单.");
    expect(rejected.candidateDocument).toMatchObject({ axisSplices: [{ copy: { sheetId: sheet, index: 1 } }] });
    expect(JSON.stringify(rejected.candidateDocument)).not.toContain('"layout"');
    expect(sdk.decidePreview(rejected.id, "rejected")).toBe(true);
    await expect(declined).resolves.toMatchObject({ value: { status: "rejected" } });
    expect(workbook.revision).toBe(0);

    const approval = nextPreview(sdk);
    const approved = sdk.invoke({ toolName: "document_edit", operationId: "copy-approve", input });
    expect(sdk.decidePreview((await approval).id, "approved")).toBe(true);
    const written = await approved;
    expect(written.value).toMatchObject({ status: "committed", receipt: { revision: 1, axisSplices: [{
      axis: "row", index: 3, count: 2, copy: { sheetId: sheet, index: 1 }
    }] } });
    expect(JSON.stringify(written.value)).not.toContain('"layout"');
    expect(workbook.readCell({ sheetId: sheet, row: 3, column: 0 }).input).toMatchObject({ value: "0007" });
    expect(workbook.readCell({ sheetId: sheet, row: 5, column: 0 }).input).toMatchObject({ value: "0009" });
    expect(workbook.snapshot().axisSplices?.[0]?.copy?.layout?.cells).toContainEqual({ row: 3, column: 6, style: 1 });
    await workbook.undo("undo-copy");
    expect(workbook.readCell({ sheetId: sheet, row: 3, column: 0 }).input).toMatchObject({ value: "0009" });
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews a progress column through shared validation commands", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const target = { sheetId: sheet, range: "H3:H1048576" };
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "progress-rule", input: { operations: [
      { op: "setDataValidation", target, params: { type: "progress" } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain("H3:H1048576");
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, validationChanges: { addedCount: 1 } } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "progress-read", input: { query: { op: "dataValidations", target } } });
    expect(read.value).toMatchObject({ validations: [{ range: "H3:H1048576", definition: { type: "progress", allowBlank: true } }] });
    await workbook.undo("undo-progress-rule");
    expect(workbook.dataValidations(sheet)).toEqual([]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a text column and publishes an exact identity string in the same operation", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const target = { sheetId: sheet, range: "H3:H1048576" };
    const identity = "110000200001019996";
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "identity-column", input: { operations: [
      { op: "setDataValidation", target, params: { type: "citizenId" } },
      { op: "setCells", target: { sheetId: sheet, range: "H3" }, params: { cells: [[{ kind: "value", value: identity }]] } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain("H3:H1048576");
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 1, validationChanges: { addedCount: 1 } } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "identity-rule", input: {
      query: { op: "dataValidations", target }
    } });
    expect(read.value).toMatchObject({ validations: [{ range: "H3:H1048576", definition: { type: "citizenId" } }] });
    const address = { sheetId: sheet, row: 2, column: 7 };
    expect(workbook.readCell(address).input).toEqual({ kind: "value", value: identity });
    await workbook.undo("undo-identity-column");
    expect(workbook.dataValidations(sheet)).toEqual([]);
    expect(workbook.readCell(address).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads native validation rules and requires explicit acknowledgement of an advisory formula result", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook);
  try {
    const target = { sheetId: sheet, range: "E3" };
    const setup = await sdk.invoke({ toolName: "document_edit", operationId: "validation-set", input: { operations: [
      { op: "setDataValidation", target, params: { type: "whole", operator: "between", first: 1, second: 100,
        alert: { level: "warning", message: "Check the amount." } } }
    ] } });
    expect(setup.value).toMatchObject({ status: "committed", receipt: { changedCells: 0, validationChanges: { addedCount: 1 } } });
    const rules = await sdk.invoke({ toolName: "document_read", operationId: "validation-read", input: {
      query: { op: "dataValidations", target, params: { limit: 1 } }
    } });
    expect(rules.value).toMatchObject({ validationCount: 1, validations: [{ range: "E3", definition: { type: "whole" } }] });
    const edit = { operations: [{ op: "setCells", target, params: { cells: [[{ kind: "formula", formula: "=C3+1" }]] } }] };

    const firstWarning = nextPreview(sdk);
    const first = sdk.invoke({ toolName: "document_edit", operationId: "validation-decline", input: edit });
    const declined = await firstWarning;
    expect(declined.candidateText).toContain("订单!E3 · Check the amount.");
    expect(workbook.readCell({ sheetId: sheet, row: 2, column: 4 }).input).toBeNull();
    expect(sdk.decidePreview(declined.id, "rejected")).toBe(true);
    expect((await first).value).toMatchObject({ status: "rejected" });
    expect(workbook.revision).toBe(1);

    const secondWarning = nextPreview(sdk);
    const second = sdk.invoke({ toolName: "document_edit", operationId: "validation-approve", input: edit });
    expect(sdk.decidePreview((await secondWarning).id, "approved")).toBe(true);
    expect((await second).value).toMatchObject({ status: "committed", receipt: { changedCells: 1 } });
    expect(workbook.readCell({ sheetId: sheet, row: 2, column: 4 }).result).toEqual({ status: "value", value: 251 });
    await workbook.undo("validation-undo");
    expect(workbook.readCell({ sheetId: sheet, row: 2, column: 4 }).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a cross-sheet dynamic validation source and typed selection through shared commands", async () => {
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...original.sheets[0]!, cells: [...original.sheets[0]!.cells,
      { row: 1, column: 10, input: { kind: "formula", formula: "=SEQUENCE(3,1,10,10)" } }] }, original.sheets[1]!
  ] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: "summary", range: "B2" };
  const point = { sheetId: "summary", row: 1, column: 1 };
  const source = { kind: "range", sheetId: sheet, a1: "K2", spill: true };
  try {
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "configure-lookup", input: { operations: [
      { op: "setDataValidation", target, params: { type: "list", source, alert: { level: "stop" } } },
      { op: "setCells", target, params: { value: 30 } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain('Set list validation in "汇总" B2 using 订单!K2#.');
    expect(workbook.validationAt(point)).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 1 } });
    expect(workbook.validationAt(point)?.options).toEqual([10, 20, 30]);
    expect(workbook.readCell(point).input).toEqual({ kind: "value", value: 30 });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-lookup", input: { query: { op: "dataValidations", target } } });
    expect(read.value).toMatchObject({ validations: [{ range: "B2", definition: { source } }] });
    await workbook.undo("undo-configure-lookup");
    expect(workbook.validationAt(point)).toBeNull();
    expect(workbook.readCell(point).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews native mixed list references and validates both rows in one AI edit", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "H2:H3" };
  const source = { kind: "range", a1: "$A2:$B2", relative: true };
  const first = { sheetId: sheet, row: 1, column: 7 }, second = { ...first, row: 2 };
  try {
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "set-relative-list", input: { operations: [
      { op: "setDataValidation", target, params: { type: "list", source, alert: { level: "stop" } } },
      { op: "setCells", target, params: { cells: [[{ kind: "value", value: "0007" }], [{ kind: "value", value: "0008" }]] } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain('Set list validation in "订单" H2:H3 using $A2:$B2 with relative references.');
    expect(workbook.validationAt(first)).toBeNull();
    expect(workbook.readCell(second).input).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 2 } });
    expect(workbook.validationAt(first)?.options).toEqual(["0007", "华南"]);
    expect(workbook.validationAt(second)?.options).toEqual(["0008", "华东"]);
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-relative-list", input: { query: { op: "dataValidations", target } } });
    expect(read.value).toMatchObject({ validations: [{ range: "H2:H3", definition: { source } }] });
    await workbook.undo("undo-relative-list");
    expect(workbook.validationAt(first)).toBeNull();
    expect(workbook.readCell(second).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews every area that shares the anchor cell's validation settings before committing", async () => {
  const first = { sheetId: sheet, row: 1, column: 7 }, second = { ...first, row: 3 };
  const workbook = await openWorkbook({ ...original, sheets: original.sheets.map(entry => entry.id === sheet ? {
    ...entry, validations: [
      { range: parseWorkbookRange(sheet, "H2"), definition: { type: "list", source: { kind: "range", a1: "$A2:$B2", relative: true } } },
      { range: parseWorkbookRange(sheet, "H4"), definition: { type: "list", source: { kind: "range", a1: "$A4:$B4", relative: true } } }
    ]
  } : entry) });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "update-matching-validation", input: { operations: [
      { op: "setDataValidation", target: { sheetId: sheet, range: "H2" }, params: { type: "list", applyToMatching: true,
        source: { kind: "range", a1: "$B2:$C2", relative: true } } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain('Set list validation in "订单" H2 using $B2:$C2 with relative references.');
    expect(preview.candidateText).toContain('Set list validation in "订单" H4 using $B4:$C4 with relative references.');
    expect(workbook.validationAt(first)?.options).toEqual(["0007", "华南"]);
    expect(workbook.validationAt(second)?.options).toEqual(["0009", "华东"]);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 0,
      validationChanges: { addedCount: 2, removedCount: 2 } } });
    expect(workbook.validationAt(first)?.options).toEqual(["华南", 1000]);
    expect(workbook.validationAt(second)?.options).toEqual(["华东", 120]);
    await workbook.undo("undo-matching-validation");
    expect(workbook.validationAt(first)?.options).toEqual(["0007", "华南"]);
    expect(workbook.validationAt(second)?.options).toEqual(["0009", "华东"]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("previews duplicate row groups and applies only their reviewed cell formatting", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const target = { sheetId: sheet, range: "A1:D4" };
    const kind = "highlightDuplicateRows", options = { columns: ["B"], header: true };
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-duplicate-row-groups", input: {
      query: { op: "previewDataCleanup", target, params: { kind, options } }
    } });
    expect(read.value).toMatchObject({ kind, groupCount: 1, matchedRows: 2, sample: [{ row: 3, group: 1 }, { row: 4, group: 1 }] });
    const cell = { sheetId: sheet, row: 2, column: 0 };
    const before = workbook.readCell(cell).input;
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "mark-duplicate-row-groups", input: {
      operations: [{ op: kind, target, params: options }]
    } });
    const approval = await ready;
    expect(approval.candidateText).toContain('Apply group backgrounds to 8 cells in duplicate rows inside "订单" A2:D4.');
    expect(workbook.readFormat(cell).background).toBeFalsy();
    expect(sdk.decidePreview(approval.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { cleanupEffects: [{ kind, affected: 8 }] } });
    expect(workbook.readCell(cell).input).toEqual(before);
    expect(workbook.readFormat(cell).background).toBe("#dbeafe");
    await workbook.undo("undo-mark-duplicate-rows");
    expect(workbook.readFormat(cell).background).toBeFalsy();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("previews deduplication through document_read and reviews the same native command with moved formulas", async () => {
  const entries = original.sheets[0]!.cells;
  const seed: WorkbookSnapshot = { ...original, sheets: [{ ...original.sheets[0]!, cells: [...entries,
    { row: 3, column: 4, input: { kind: "formula", formula: "=C4-D4" } }
  ] }, original.sheets[1]!] };
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook);
  try {
    const target = { sheetId: sheet, range: "A2:E4" };
    const options = { columns: ["B"], keep: "last" };
    const read = await sdk.invoke({ toolName: "document_read", operationId: "preview-duplicate-regions", input: {
      query: { op: "previewDataCleanup", target, params: { kind: "deduplicateRows", options } }
    } });
    expect(read.value).toMatchObject({ revision: 0, removedRows: 1, retainedRows: 2, sample: [{ row: 3, retainedRow: 4 }] });
    const edit = { operations: [{ op: "deduplicateRows", target, params: options }] };

    const firstWarning = nextPreview(sdk);
    const first = sdk.invoke({ toolName: "document_edit", operationId: "decline-duplicate-removal", input: edit });
    const declined = await firstWarning;
    expect(declined.candidateText).toContain('Remove 1 duplicate row inside "订单" A2:E4.');
    expect(sdk.decidePreview(declined.id, "rejected")).toBe(true);
    expect((await first).value).toMatchObject({ status: "rejected" });
    expect(workbook.revision).toBe(0);

    const secondWarning = nextPreview(sdk);
    const second = sdk.invoke({ toolName: "document_edit", operationId: "approve-duplicate-removal", input: edit });
    expect(sdk.decidePreview((await secondWarning).id, "approved")).toBe(true);
    expect((await second).value).toMatchObject({ status: "committed", receipt: { cleanupEffects: [{ kind: "deduplicateRows", affected: 1 }] } });
    expect(workbook.readCell({ sheetId: sheet, row: 2, column: 4 })).toMatchObject({
      input: { kind: "formula", formula: "=C3-D3" }, result: { status: "value", value: 120 }
    });
    await workbook.undo("restore-deduplicated-orders");
    expect(workbook.readCell({ sheetId: sheet, row: 3, column: 4 }).input).toEqual({ kind: "formula", formula: "=C4-D4" });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("uses the same example fill preview and approves one workbook transaction", async () => {
  const workbook = await openWorkbook({ ...original, sheets: [{ ...original.sheets[0]!, cells: [...original.sheets[0]!.cells,
    { row: 1, column: 4, input: { kind: "value", value: "0007-华南" } }
  ] }] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A2:E4" };
  const options = { column: "E", sourceColumns: ["A", "B"] };
  try {
    const result = await sdk.invoke({ toolName: "document_read", operationId: "inspect-example-fill", input: {
      query: { op: "previewDataCleanup", target, params: { kind: "fillFromExamples", options } }
    } });
    expect(result.value).toMatchObject({ selectedPattern: 1, patterns: [{ filled: 2, sample: [{ cell: "E3", value: "0008-华东" }, { cell: "E4", value: "0009-华东" }] }] });
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "apply-example-fill", input: {
      operations: [{ op: "fillFromExamples", target, params: { ...options, pattern: 1 } }]
    } });
    const candidate = await ready;
    const destination = { sheetId: sheet, row: 2, column: 4 };
    expect(candidate.candidateText).toContain('Fill 2 blank cells from examples in "订单" E2:E4.');
    expect(workbook.readCell(destination).input).toBeNull();
    expect(sdk.decidePreview(candidate.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 2, cleanupEffects: [{ kind: "fillFromExamples", affected: 2 }] } });
    expect(workbook.readCell(destination).input).toEqual({ kind: "value", value: "0008-华东" });
    await workbook.undo("undo-example-fill");
    expect(workbook.readCell(destination).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("approves a shared cleanup batch after recalculating the result of the preceding edit", async () => {
  const workbook = await openWorkbook({ ...original, sheets: [{ ...original.sheets[0]!, cells: [...original.sheets[0]!.cells,
    { row: 7, column: 7, input: { kind: "value", value: " 00 12 " } },
    { row: 7, column: 8, input: { kind: "formula", formula: "=LEN(H8)" } }
  ] }, original.sheets[1]!] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const source = { sheetId: sheet, range: "H8" }, formula = { sheetId: sheet, range: "I8" };
    const operations = [
      { op: "removeCellSpaces", target: source, params: {} },
      { op: "convertFormulasToValues", target: formula, params: {} }
    ];
    const help = await sdk.invoke({ toolName: "document_help", operationId: "cell-value-help", input: { names: operations.map(item => item.op) } });
    expect(JSON.stringify(help.value)).toContain("Select an entire dynamic array");
    const preview = await sdk.invoke({ toolName: "document_read", operationId: "preview-cell-values", input: {
      query: { op: "previewDataCleanup", target: source, params: { kind: "removeCellSpaces", options: {} } }
    } });
    expect(preview.value).toMatchObject({ revision: 0, changedCells: 1, sample: [{ cell: "H8", before: " 00 12 ", after: "0012" }] });
    const reviewed = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "approve-cell-values", input: { operations } });
    const review = await reviewed;
    expect(review.candidateText).toContain('Remove ordinary spaces from literal text in 1 cell in "订单" H8.');
    expect(review.candidateText).toContain('Store calculated results as values in 1 cell in "订单" I8.');
    const address = { sheetId: sheet, row: 7, column: 8 };
    expect(workbook.readCell(address)).toMatchObject({ input: { kind: "formula", formula: "=LEN(H8)" }, result: { status: "value", value: 7 } });
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { cleanupEffects: [
      { kind: "removeCellSpaces", affected: 1 }, { kind: "convertFormulasToValues", affected: 1 }
    ] } });
    expect(workbook.readCell(address).input).toEqual({ kind: "value", value: 4 });
    await workbook.undo("undo-cell-values");
    expect(workbook.readCell(address)).toMatchObject({ input: { kind: "formula", formula: "=LEN(H8)" }, result: { status: "value", value: 7 } });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("uses the native number tools in one review without exposing the source numbers in cleanup previews", async () => {
  const book = await openWorkbook({ ...original, sheets: [
    { ...original.sheets[0]!, cells: [...original.sheets[0]!.cells,
      { row: 7, column: 7, input: { kind: "formula", formula: '="11010519491231002X"' } },
      { row: 8, column: 7, input: { kind: "value", value: "110105194912310021" } },
      { row: 8, column: 8, input: { kind: "value", value: "existing" } }
    ] }, original.sheets[1]!
  ] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "H8:H9" };
  const kind = "highlightInvalidCitizenIds", extraction = "extractCitizenIdInfo";
  try {
    const preview = await sdk.invoke({ toolName: "document_read", operationId: "id-audit-preview", input: {
      query: { op: "previewDataCleanup", target, params: { kind, options: {} } }
    } });
    expect(preview.value).toMatchObject({ kind, invalidCells: 1, sample: ["H9"] });
    expect(JSON.stringify(preview.value)).not.toContain("110105194912310021");
    const derived = await sdk.invoke({ toolName: "document_read", operationId: "id-derived-preview", input: {
      query: { op: "previewDataCleanup", target, params: { kind: extraction, options: { field: "division" } } }
    } });
    expect(derived.value).toMatchObject({ kind: extraction, changedCells: 1, output: { range: "I8:I9" },
      sample: [{ cell: "I8", value: "北京市朝阳区" }] });
    const reviewed = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "approve-id-tools", input: {
      operations: [{ op: kind, target, params: {} }, { op: extraction, target, params: { field: "division" } }]
    } });
    const review = await reviewed;
    expect(review.candidateText).toContain('Highlight 1 invalid citizen ID cell inside "订单" H8:H9.');
    expect(review.candidateText).toContain('Insert a column and write 1 citizen ID division value into "订单" I8:I9.');
    expect(book.revision).toBe(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { cleanupEffects: [
      { kind, affected: 1 }, { kind: extraction, affected: 1, extractedField: "division" }
    ] } });
    const invalid = { sheetId: sheet, row: 8, column: 7 };
    expect(book.readFormat(invalid).background).toBe("#e5d7f5");
    expect(book.readCell({ sheetId: sheet, row: 7, column: 8 }).result).toMatchObject({ value: "北京市朝阳区" });
    expect(book.readCell({ sheetId: sheet, row: 8, column: 9 }).result).toMatchObject({ value: "existing" });
    await book.undo("undo-id-tools");
    expect(book.readFormat(invalid).background).toBeUndefined();
    expect(book.readCell({ sheetId: sheet, row: 8, column: 8 }).result).toMatchObject({ value: "existing" });
  } finally { sdk.destroy(); await book.close(); }
});

it("reviews the native data bar options and does not replace any source amount", async () => {
  const book = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "D2:D4" };
  const predicate = { kind: "dataBar", minimum: { type: "automatic" }, maximum: { type: "number", value: 200 },
    color: "#3869AF", negativeColor: "#C84752", axis: "middle", gradient: false, showValue: false };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "data-bar-schema", input: { names: ["setConditionalFormat"] } });
    expect(JSON.stringify(help.value)).toContain("dataBar");
    const preview = nextPreview(sdk);
    const writing = sdk.invoke({ toolName: "document_edit", operationId: "propose-data-bar", input: {
      operations: [{ op: "setConditionalFormat", target, params: { predicate } }]
    } });
    const review = await preview;
    expect(review.candidateText).toContain('in "订单" D2:D4 with automatic to 200 limits, middle axis, solid fill #3869AF and #C84752, and bars only.');
    expect(book.conditionalFormats(sheet)).toHaveLength(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await writing).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, conditionalFormatChanges: { afterCount: 1 } } });
    const reading = await sdk.invoke({ toolName: "document_read", operationId: "read-data-bar", input: { query: { op: "conditionalFormats", target } } });
    expect(reading.value).toMatchObject({ rules: [{ ranges: ["D2:D4"], predicate }] });
    await book.undo("undo-data-bar");
    expect(book.conditionalFormats(sheet)).toHaveLength(0);
  } finally { sdk.destroy(); await book.close(); }
});

it("reviews a color scale with its native thresholds and publishes it only after approval", async () => {
  const book = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "D2:D4" };
  const predicate = { kind: "colorScale", stops: [
    { type: "minimum", color: "#DCE9F8" }, { type: "percentile", value: 75, color: "#95AACF" }, { type: "maximum", color: "#2E5285" }
  ] };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "scale-schema", input: { names: ["setConditionalFormat"] } });
    expect(JSON.stringify(help.value)).toContain("colorScale");
    const preview = nextPreview(sdk);
    const writing = sdk.invoke({ toolName: "document_edit", operationId: "propose-scale", input: {
      operations: [{ op: "setConditionalFormat", target, params: { predicate } }]
    } });
    const review = await preview;
    expect(review.candidateText).toContain('in "订单" D2:D4 with stops minimum #DCE9F8, percentile 75 #95AACF, maximum #2E5285.');
    expect(book.conditionalFormats(sheet)).toHaveLength(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await writing).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, conditionalFormatChanges: { afterCount: 1 } } });
    const minimum = { sheetId: sheet, row: 2, column: 3 };
    expect(book.readDataColor(minimum, "fill")).toBe("#DCE9F8");
    const reading = await sdk.invoke({ toolName: "document_read", operationId: "read-scale", input: { query: { op: "conditionalFormats", target } } });
    expect(reading.value).toMatchObject({ rules: [{ ranges: ["D2:D4"], predicate }] });
    await book.undo("undo-scale");
    expect(book.conditionalFormats(sheet)).toHaveLength(0);
  } finally { sdk.destroy(); await book.close(); }
});

it("filters and sorts using a displayed icon from a formatted sample cell, with approval and undo", async () => {
  const book = await openWorkbook({ ...original, sheets: original.sheets.map(entry => entry.id === sheet ? {
    ...entry, conditionalFormats: [{ id: "status-arrows", ranges: [parseWorkbookRange(sheet, "C2:C3")], style: {}, stopIfTrue: false,
      predicate: { kind: "iconSet", set: "3Arrows", reverse: true, showValue: false, thresholds: [
        { type: "number", value: 200, inclusive: true }, { type: "number", value: 900, inclusive: false }
      ] } }]
  } : entry) });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A1:C4" };
  const icon = { set: "3Arrows", index: 1 };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "data-icon-help", input: { names: ["setWorksheetFilter", "sortRows"] } });
    expect(JSON.stringify(help.value)).toContain("conditionalIcon");
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-sampled-icon", input: {
      query: { op: "readRange", target: { sheetId: sheet, range: "C3" }, params: { includeFormat: true } }
    } });
    expect(read.value).toMatchObject({ cells: [{ address: "C3", status: "value", value: 250, conditionalIcon: icon }] });

    const filterPreview = nextPreview(sdk);
    const filtering = sdk.invoke({ toolName: "document_edit", operationId: "filter-sampled-icon", input: { operations: [
      { op: "setWorksheetFilter", target, params: { columns: [{ column: "C", rule: { kind: "icon", icons: [icon, null] } }] } }
    ] } });
    const filter = await filterPreview;
    expect(filter.candidateText).toContain('Filter "订单" A1:C4. This will hide 1 row.');
    expect(book.filteredRows(sheet)).toEqual([]);
    expect(sdk.decidePreview(filter.id, "approved")).toBe(true);
    await expect(filtering).resolves.toMatchObject({ value: { status: "committed" } });
    expect(book.filteredRows(sheet)).toEqual([1]);
    await book.undo("undo-icon-filter");
    expect(book.filteredRows(sheet)).toEqual([]);

    const point = { sheetId: sheet, row: 1, column: 0 };
    const sortPreview = nextPreview(sdk);
    const sorting = sdk.invoke({ toolName: "document_edit", operationId: "sort-sampled-icon", input: { operations: [
      { op: "sortRows", target, params: { header: true, keys: [{ column: "C", icon, position: "first" }] } }
    ] } });
    const sort = await sortPreview;
    expect(sort.candidateText).toContain("column C 3Arrows icon 2 first");
    expect(book.readCell(point).input).toMatchObject({ value: "0007" });
    expect(sdk.decidePreview(sort.id, "approved")).toBe(true);
    await expect(sorting).resolves.toMatchObject({ value: { status: "committed" } });
    expect(book.readCell(point).input).toMatchObject({ value: "0008" });
    await book.undo("undo-icon-order");
    expect(book.readCell(point).input).toMatchObject({ value: "0007" });
  } finally { sdk.destroy(); await book.close(); }
});

it("discovers and reviews a custom list and Chinese sort method before applying either", async () => {
  const book = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A2:C4" };
  const keys = [{ column: "B", direction: "asc", customList: ["华东", "华南"] }];
  const sort = { scope: "worksheet", axis: "row", target, keys, sortMethod: "stroke" };
  const point = { sheetId: sheet, row: 1, column: 0 };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "sequence-help", input: { names: ["sortRows", "sortColumns"] } });
    expect(JSON.stringify(help.value)).toContain("customList");
    expect(JSON.stringify(help.value)).toContain("sortMethod");
    const pending = nextPreview(sdk);
    const editing = sdk.invoke({ toolName: "document_edit", operationId: "sort-by-region-sequence", input: {
      operations: [{ op: "sortRows", target, params: { header: false, keys, sortMethod: "stroke" } }]
    } });
    const preview = await pending;
    expect(preview.candidateText).toContain('column B custom order "华东" → "华南" with Chinese stroke order.');
    expect(preview.candidateDocument).toMatchObject({ sortChanges: [{ before: null, after: sort }] });
    expect(book.readCell(point).input).toMatchObject({ value: "0007" });
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await expect(editing).resolves.toMatchObject({ value: { status: "committed", receipt: { sortChangeCount: 1 } } });
    expect(book.readCell(point).input).toMatchObject({ value: "0008" });
    const directory = await sdk.invoke({ toolName: "document_read", operationId: "sequence-directory", input: {} });
    expect(directory.value).toMatchObject({ sheets: [{ sheetId: sheet, sorts: [sort] }, { sheetId: "summary" }] });
    await book.undo("undo-region-sequence");
    expect(book.readCell(point).input).toMatchObject({ value: "0007" });
    expect(book.directory().sheets[0]?.sorts).toBeUndefined();
  } finally { sdk.destroy(); await book.close(); }
});

it("reviews the shown icon family, strict cutoff and hidden values before changing the workbook", async () => {
  const book = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(book, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "C2:C4" };
  const predicate = { kind: "iconSet", set: "3Arrows", reverse: false, showValue: false, thresholds: [
    { type: "number", value: 200, inclusive: true }, { type: "formula", formula: "=$C$3", inclusive: false }
  ] };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "icon-schema", input: { names: ["setConditionalFormat"] } });
    expect(JSON.stringify(help.value)).toContain("3Arrows");
    const pending = nextPreview(sdk);
    const writing = sdk.invoke({ toolName: "document_edit", operationId: "propose-icon-set", input: {
      operations: [{ op: "setConditionalFormat", target, params: { predicate } }]
    } });
    const review = await pending;
    expect(review.candidateText).toContain('in "订单" C2:C4 using 3Arrows (≥ 200, > =$C$3), standard order and icons only.');
    const point = { sheetId: sheet, row: 2, column: 2 };
    expect(book.readConditionalIcon(point)).toBeUndefined();
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await writing).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, conditionalFormatChanges: { afterCount: 1 } } });
    expect(book.readConditionalIcon(point)).toEqual({ set: "3Arrows", index: 1, showValue: false });
    const reading = await sdk.invoke({ toolName: "document_read", operationId: "read-icon-set", input: { query: { op: "conditionalFormats", target } } });
    expect(reading.value).toMatchObject({ rules: [{ ranges: ["C2:C4"], predicate }] });
    await book.undo("undo-icon-set");
    expect(book.readConditionalIcon(point)).toBeUndefined();
    expect(book.readCell(point).input).toEqual({ kind: "value", value: 250 });
  } finally { sdk.destroy(); await book.close(); }
});

it("discovers conditional formats and creates the native frequency report only after approval", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "B2:B4" };
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "frequency-help",
      input: { names: ["conditionalFormats", "duplicateFrequencies", "setConditionalFormat", "createDuplicateFrequencyReport"] } });
    expect(help.value).toMatchObject({ entries: [
      { name: "conditionalFormats", effect: "read" }, { name: "duplicateFrequencies", effect: "read" },
      { name: "setConditionalFormat", effect: "write" }, { name: "createDuplicateFrequencyReport", effect: "write" }
    ] });
    const counts = await sdk.invoke({ toolName: "document_read", operationId: "frequency-counts",
      input: { query: { op: "duplicateFrequencies", target } } });
    expect(counts.value).toMatchObject({ groupCount: 1, repeatedCells: 2, groups: [{ count: 2, value: "华东", first: "B3" }] });
    const rulesPreview = nextPreview(sdk);
    const editing = sdk.invoke({ toolName: "document_edit", operationId: "format-duplicates", input: { operations: [{
      op: "setConditionalFormat", target, params: { id: "repeat", predicate: { kind: "duplicate" }, style: { background: "#FFEABB" }, stopIfTrue: true }
    }] } });
    const preview = await rulesPreview;
    expect(preview.candidateText).toContain('Set duplicate conditional format at priority 1 in "订单" B2:B4.');
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await editing).value).toMatchObject({ status: "committed", receipt: { conditionalFormatChanges: { afterCount: 1 } } });
    const rules = await sdk.invoke({ toolName: "document_read", operationId: "frequency-rules",
      input: { query: { op: "conditionalFormats", target } } });
    expect(rules.value).toMatchObject({ rules: [{ id: "repeat", priority: 1, ranges: ["B2:B4"], stopIfTrue: true }] });
    const report = { operations: [{ op: "createDuplicateFrequencyReport", target, params: { name: "重复统计" } }] };
    const pending = nextPreview(sdk);
    const refused = sdk.invoke({ toolName: "document_edit", operationId: "frequency-decline", input: report });
    const review = await pending;
    expect(review.candidateText).toContain('Add worksheet "重复统计"');
    expect(sdk.decidePreview(review.id, "rejected")).toBe(true);
    expect((await refused).value).toMatchObject({ status: "rejected" });
    expect(workbook.worksheets()).toHaveLength(2);
    const confirmation = nextPreview(sdk);
    const approved = sdk.invoke({ toolName: "document_edit", operationId: "frequency-accept", input: report });
    expect(sdk.decidePreview((await confirmation).id, "approved")).toBe(true);
    expect((await approved).value).toMatchObject({ status: "committed", receipt: { changedCells: 4 } });
    expect(workbook.charts()[0]?.binding.categories?.sheetId).toBe(workbook.worksheets()[1]?.id);
    await workbook.undo("frequency-undo");
    expect(workbook.worksheets()).toHaveLength(2);
    expect(workbook.conditionalFormats(sheet)).toHaveLength(1);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads a local image reference, reviews reusing it, and keeps source bytes outside the model tools", async () => {
  const photo = { id: "photo", mimeType: "image/png",
    data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII=" } as const;
  const image = { kind: "image", assetId: photo.id, alt: "商品缩略图" } as const;
  const workbook = await openWorkbook({ ...original, imageAssets: [photo], sheets: original.sheets.map(item => item.id === sheet
    ? { ...item, cells: [...item.cells, { row: 1, column: 7, input: image }] } : item) });
  const source = { sheetId: sheet, range: "H2" };
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "picture-help", input: { names: ["setCells", "pasteCells"] } });
    expect(help.summary).toContain("assetId");
    expect(help.summary).not.toContain("imageAssets");
    const read = await sdk.invoke({ toolName: "document_read", operationId: "picture-read", input: { query: { op: "readRange", target: source } } });
    expect(read.value).toMatchObject({ cells: [{ address: "H2", status: "image", image: { assetId: photo.id, alt: image.alt } }] });
    expect(read.summary).not.toContain(photo.data);

    const target = { sheetId: sheet, range: "H3" };
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "picture-model-bytes", input: { operations: [
      { op: "setCells", target, params: { cells: [[image]], imageAssets: [photo] } }
    ] } })).rejects.toThrow(/using the workbook editor/);
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "paste-model-bytes", input: { operations: [
      { op: "pasteCells", target, params: { cells: [[image]], imageAssets: [photo] } }
    ] } })).rejects.toThrow(/using the workbook editor/);
    const review = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "picture-reuse", input: { operations: [
      { op: "setCells", target, params: { cells: [[image]] } }
    ] } });
    const preview = await review;
    expect(preview.candidateText).toContain('Image "商品缩略图"');
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed" });
    const destination = { sheetId: sheet, row: 2, column: 7 };
    expect(workbook.readCell(destination).input).toEqual(image);
    expect(workbook.snapshot().imageAssets).toHaveLength(1);
    await workbook.undo("undo-picture-reuse");
    expect(workbook.readCell(destination).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads floating picture placements and reviews moving and rotating an image without disclosing its bytes", async () => {
  const photo = { id: "floating-photo", mimeType: "image/png",
    data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT4sAAAAASUVORK5CYII=" } as const;
  const id = "49d69113-63a5-456e-98cd-bfb48a1f64d7";
  const before = { id, name: "订单插图", assetId: photo.id, order: 0, anchor: {
    sheetId: sheet, from: { row: 2, column: 7, x: 0, y: 0 }, to: { row: 6, column: 9, x: 0, y: 0 }
  } };
  const target = { sheetId: sheet, range: "H3:I6" };
  const workbook = await openWorkbook({ ...original, imageAssets: [photo], pictures: [before] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const read = await sdk.invoke({ toolName: "document_read", operationId: "floating-picture-source", input: { pictures: { sheetId: sheet } } });
    expect(read.value).toMatchObject({ pictureCount: 1, pictures: [{ id, target, assetId: photo.id, rotation: 0 }] });
    expect(read.summary).not.toContain(photo.data);
    const help = await sdk.invoke({ toolName: "document_help", operationId: "picture-authoring-help", input: { names: ["createFloatingPicture", "updateFloatingPicture"] } });
    expect(help.summary).not.toContain("imageAssets");
    expect(JSON.stringify(help.value)).toContain("clockwise angle");
    await expect(sdk.invoke({ toolName: "document_edit", operationId: "floating-picture-model-bytes", input: { operations: [
      { op: "createFloatingPicture", target, params: { assetId: photo.id, imageAssets: [photo] } }
    ] } })).rejects.toThrow(/using the workbook editor/);

    const reviewing = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "move-floating-picture", input: { operations: [
      { op: "updateFloatingPicture", target, params: { id, rotation: 90, position: { from: { cell: "J8" }, to: { cell: "L12" } } } }
    ] } });
    const review = await reviewing;
    expect(review.candidateText).toContain('Update floating picture "订单插图" in "订单" J8:K11.');
    expect(review.candidateText).toContain("Rotation 0° → 90°");
    expect(workbook.pictures()).toEqual([before]);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });
    expect(workbook.pictures()[0]).toMatchObject({ rotation: 90, anchor: { from: { row: 7, column: 9 } } });
    await workbook.undo("undo-floating-picture");
    expect(workbook.pictures()).toEqual([before]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a text box as a native drawing without changing its covered cells", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A2:C5" };
  const cell = { sheetId: sheet, row: 1, column: 0 };
  try {
    const initial = workbook.readCell(cell).input;
    const reviewing = nextPreview(sdk);
    const applying = sdk.invoke({ toolName: "document_edit", operationId: "place-text-box", input: { operations: [
      { op: "createFloatingShape", target, params: { preset: "textBox", name: "核对说明", text: "订单\n已核对", rotation: 30, style: { bold: true } } }
    ] } });
    const review = await reviewing;
    expect(review.candidateText).toContain('"核对说明" in "订单" A2:C5.');
    expect(review.candidateText).toContain("订单\n已核对");
    expect(review.candidateText).toContain("Rotation 30°");
    expect(workbook.shapes()).toEqual([]);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(applying).resolves.toMatchObject({ value: { status: "committed" } });
    const listed = await sdk.invoke({ toolName: "document_read", operationId: "list-native-shapes", input: { shapes: { sheetId: sheet } } });
    expect(listed.value).toMatchObject({ shapeCount: 1, shapes: [{ target, preset: "textBox", text: "订单\n已核对", rotation: 30, style: { bold: true } }] });
    expect(workbook.readCell(cell).input).toEqual(initial);
    await workbook.undo("undo-text-box");
    expect(workbook.shapes()).toEqual([]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("publishes a pasted input and display format together after approval", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "paste-help", input: { names: ["pasteCells"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "pasteCells", effect: "write" }] });
    const input = { operations: [{ op: "pasteCells", target: { sheetId: sheet, range: "E2:E4" }, params: {
      cells: [[{ kind: "formula", formula: "=B2-C2" }], [{ kind: "formula", formula: "=B3-C3" }]],
      source: { rows: [1, 2], startColumn: 3 }, rowOffsets: [0, 2],
      formats: { styles: [{ numberFormat: "0.00" }], indexes: [[0], [0]] }
    } }] };
    const request = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "paste-approved", input });
    const preview = await request;
    expect(preview.candidateText).toContain("E4");
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed", receipt: { changedCells: 2 } });
    const first = { sheetId: sheet, row: 1, column: 4 }, last = { ...first, row: 3 };
    expect(workbook.readCell(first)).toMatchObject({ input: { formula: "=C2-D2" }, result: { value: 0 } });
    expect(workbook.readCell(last)).toMatchObject({ input: { formula: "=C4-D4" }, result: { value: 120 } });
    expect(workbook.readFormat(last).numberFormat).toBe("0.00");
    expect(workbook.readCell({ ...first, row: 2 }).input).toBeNull();
    await workbook.undo("undo-approved-paste");
    expect(workbook.readCell(last).input).toBeNull();
    expect(workbook.readFormat(last)).toEqual({});
  } finally { sdk.destroy(); await workbook.close(); }
});

it("shows the actual outline edit in approval and returns its exact toggle target in document_read", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "A2:A4" };
  try {
    const ready = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "group-rows", input: { operations: [
      { op: "groupWorksheetAxis", target, params: { axis: "row" } },
      { op: "setWorksheetGroupCollapsed", target, params: { axis: "row", level: 1, collapsed: true } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain('On "订单", create an initially collapsed group for row 2:4 at detail level 1.');
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await result).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, dimensions: {
      outline: { count: 1, groups: [{ axis: "row", range: "A2:A4", level: 1, before: null, after: true }] }
    } } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-group", input: {
      query: { op: "outlineGroups", target: { sheetId: sheet, range: "B3" }, params: { axis: "row" } }
    } });
    expect(read.value).toMatchObject({ groupCount: 1, groups: [{ range: "A2:A4", level: 1, collapsed: true, summary: "before" }] });
    await workbook.undo("undo-ai-group");
    expect(workbook.worksheetOutline(sheet)).toBeUndefined();
  } finally {
    sdk.destroy();
    await workbook.close();
  }
});

it("reviews both axes and preserves per-series combination settings through the workbook tools", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "combination-help", input: { names: ["createChart"] } });
    expect(JSON.stringify(help.value)).toContain("valueAxes");
    const named = sdk.captureRequest();
    const pending = nextPreview(sdk);
    const valueAxes = { secondary: { min: 0, max: 1, format: "0.0%" } };
    const operations = [{
      op: "createChart", target: { sheetId: sheet, range: "C1:D4" },
      params: { type: "combination", title: "双轴", dataLayout: { headers: true, categories: false }, valueAxes }
    }];
    const execution = sdk.invoke({ toolName: "document_edit", requestId: named.id, operationId: "create-combination", input: { operations } });
    const review = await pending;
    expect(review.candidateText).toContain("C2:C4 (column, primary axis)");
    expect(review.candidateText).toContain("D2:D4 (line, secondary axis)");
    expect(review.candidateText).toContain("secondary axis 0 to 1, 0.0% ticks");
    expect(workbook.charts()).toHaveLength(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await execution).value).toMatchObject({ status: "committed" });

    const wire = sdk.captureRequest();
    const detail = await sdk.invoke({ toolName: "document_read", requestId: wire.id, operationId: "read-combination",
      input: { charts: { sheetId: sheet } } });
    expect(detail.value).toMatchObject({ charts: [{ title: "双轴", type: "combination", valueAxes,
      target: { sheetId: sheet, range: "C6:H18" }, binding: { series: [
      { values: { range: "C2:C4" }, plot: { type: "column", axis: "primary" } },
      { values: { range: "D2:D4" }, plot: { type: "line", axis: "secondary" } }
    ] } }] });
    await workbook.undo("undo-ai-combination");
    expect(workbook.charts()).toHaveLength(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("stages a colored multi-selection rule and its input through the shared workbook commands", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "J2" }, cell = { sheetId: sheet, row: 1, column: 9 };
  const params = { type: "list", source: { kind: "options", values: ["Open", "Paid"] },
    multiple: true, optionColors: ["#336699"], alert: { level: "stop" } };
  try {
    const ready = nextPreview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "multi-list", input: { operations: [
      { op: "setDataValidation", target, params }, { op: "setCells", target, params: { value: "Paid,Open" } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain("with multiple selections and colored labels");
    expect(workbook.validationAt(cell)).toBeNull();
    expect(workbook.readCell(cell).input).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await pending).value).toMatchObject({ status: "committed" });
    expect(workbook.validationAt(cell)?.rule.definition).toMatchObject(params);
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: "Paid,Open" });
    await workbook.undo("undo-multi-list");
    expect(workbook.validationAt(cell)).toBeNull();
    expect(workbook.readCell(cell).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews formula validation and uses it for both staged edits and later input", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "J2:J4" };
  const point = { sheetId: sheet, row: 1, column: 9 };
  const formula = "=AND(ISNUMBER(J2),COUNTIF($J$2:$J$4,J2)=1)";
  const params = { type: "custom", formula, alert: { level: "stop" } };
  try {
    const ready = nextPreview(sdk);
    const write = sdk.invoke({ toolName: "document_edit", operationId: "custom-validation", input: { operations: [
      { op: "setDataValidation", target, params },
      { op: "setCells", target: { ...target, range: "J2" }, params: { value: 5 } }
    ] } });
    const preview = await ready;
    expect(preview.candidateText).toContain('Set custom validation in "订单" J2:J4 using ' + formula);
    expect(workbook.validationAt(point)).toBeNull();
    expect(workbook.readCell(point).input).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    expect((await write).value).toMatchObject({ status: "committed", receipt: { changedCells: 1 } });
    const result = await sdk.invoke({ toolName: "document_read", operationId: "read-custom-validation",
      input: { query: { op: "dataValidations", target } } });
    expect(result.value).toMatchObject({ validations: [{ range: "J2:J4", definition: params }] });

    // Verify rejection on the calculated candidate before approval of another edit.
    await expect(sdk.invoke({ toolName: "document_read", operationId: "duplicate-custom-input",
      input: { query: { op: "evaluateEdit", target, params: {
        operations: [{ op: "setCells", target: { ...target, range: "J3" }, params: { value: 5 } }],
        read: { op: "readRange" }
      } } } }))
      .rejects.toMatchObject({ code: "validation-blocked" });
    expect(workbook.revision).toBe(1);
    await workbook.undo("undo-custom-validation");
    expect(workbook.validationAt(point)).toBeNull();
    expect(workbook.readCell(point).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews the formula and exact coverage of a native conditional format before publishing", async () => {
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "H2:I4" };
  const predicate = { kind: "formula", formula: "=$C2>=200" };
  try {
    const ready = nextPreview(sdk);
    const operation = sdk.invoke({ toolName: "document_edit", operationId: "ai-condition", input: { operations: [
      { op: "setConditionalFormat", target, params: { id: "threshold", predicate, style: { background: "#CCEEDD" }, stopIfTrue: true } }
    ] } });
    const review = await ready;
    expect(review.candidateText).toContain('Set formula conditional format at priority 1 in "订单" H2:I4 using =$C2>=200.');
    expect(workbook.conditionalFormats(sheet)).toEqual([]);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await operation).value).toMatchObject({ status: "committed", receipt: { changedCells: 0, conditionalFormatChanges: { afterCount: 1 } } });
    expect(workbook.conditionalPreviewMatches(sheet, "threshold")).toEqual({ 0: { 0: true, 1: true }, 1: { 0: true, 1: true } });
    const query = await sdk.invoke({ toolName: "document_read", operationId: "read-ai-condition",
      input: { query: { op: "conditionalFormats", target } } });
    expect(query.value).toMatchObject({ rules: [{ ranges: ["H2:I4"], predicate, stopIfTrue: true }] });
    await workbook.undo("undo-ai-condition");
    expect(workbook.conditionalPreviewMatches(sheet, "threshold")).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a directed worksheet line and reads the ordered endpoints after approval", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: sheet, range: "B7:F7" };
  try {
    const reviewing = nextPreview(sdk);
    const applying = sdk.invoke({ toolName: "document_edit", operationId: "place-connector", input: { operations: [
      { op: "createFloatingShape", target, params: { preset: "line", name: "复核方向",
        endpoints: { start: { cell: "F7", y: 6 }, end: { cell: "B7", y: 6 } },
        connector: { tailEnd: { type: "triangle" } } } }
    ] } });
    const review = await reviewing;
    expect(review.candidateText).toContain("Start F7 (0, 6), no marker. End B7 (0, 6), triangle.");
    expect(workbook.shapes()).toEqual([]);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(applying).resolves.toMatchObject({ value: { status: "committed" } });
    const listed = await sdk.invoke({ toolName: "document_read", operationId: "list-connector", input: { shapes: { sheetId: sheet } } });
    expect(listed.value).toMatchObject({ shapeCount: 1, shapes: [{ preset: "line",
      connector: { flipHorizontal: true, tailEnd: { type: "triangle" } },
      endpoints: { start: { cell: "F7", x: 0, y: 6 }, end: { cell: "B7", x: 0, y: 6 } } }] });
    const resizing = nextPreview(sdk);
    const resized = sdk.invoke({ toolName: "document_edit", operationId: "resize-connector-marker", input: { operations: [
      { op: "updateFloatingShape", target, params: { id: workbook.shapes()[0]!.id,
        connector: { tailEnd: { type: "triangle", width: "lg", length: "sm" } } } }
    ] } });
    const resize = await resizing;
    expect(resize.candidateText).toContain("triangle (large width, small length)");
    expect(sdk.decidePreview(resize.id, "approved")).toBe(true);
    await expect(resized).resolves.toMatchObject({ value: { status: "committed" } });
    await workbook.undo("undo-connector-marker");
    expect(workbook.shapes()[0]?.connector?.tailEnd).toMatchObject({ width: "med", length: "med" });
    await workbook.undo("undo-connector");
    expect(workbook.shapes()).toEqual([]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("offers native connection sites and reviews binding and target movement in the same drawing commands", async () => {
  const workbook = await openWorkbook(original);
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const intake = { sheetId: sheet, range: "B7:C9" }, review = { sheetId: sheet, range: "H8:I10" };
  try {
    const preparation = workbook.prepare({ operationId: "connection-targets", baseRevision: workbook.revision, commands: [
      { name: "createFloatingShape", target: parseWorkbookRange(sheet, intake.range), params: { preset: "rect", name: "受理" } },
      { name: "createFloatingShape", target: parseWorkbookRange(sheet, review.range), params: { preset: "textBox", name: "复核" } }
    ] });
    await workbook.commit(preparation.id);
    const listed = await sdk.invoke({ toolName: "document_read", operationId: "discover-connection-sites", input: { shapes: { sheetId: sheet } } });
    const [left, right] = workbook.shapes();
    expect(listed.value).toMatchObject({ shapes: [
      { id: left!.id, connectionSites: expect.arrayContaining([{ site: 3, unrotatedXPercent: 100, unrotatedYPercent: 50 }]) },
      { id: right!.id, connectionSites: expect.arrayContaining([{ site: 1, unrotatedXPercent: 0, unrotatedYPercent: 50 }]) }
    ] });
    const reviewing = nextPreview(sdk);
    const attaching = sdk.invoke({ toolName: "document_edit", operationId: "attach-drawings", input: { operations: [
      { op: "createFloatingShape", target: intake, params: { preset: "line", name: "审签流程",
        connector: { startConnection: { shapeId: left!.id, site: 3 }, endConnection: { shapeId: right!.id, site: 1 } } } }
    ] } });
    const binding = await reviewing;
    expect(binding.candidateText).toContain('attached to "受理" at site 3');
    expect(binding.candidateText).toContain('attached to "复核" at site 1');
    expect(workbook.shapes()).toHaveLength(2);
    expect(sdk.decidePreview(binding.id, "approved")).toBe(true);
    await expect(attaching).resolves.toMatchObject({ value: { status: "committed" } });

    const line = workbook.shapes()[2];
    const movement = nextPreview(sdk);
    const moving = sdk.invoke({ toolName: "document_edit", operationId: "turn-connected-target", input: { operations: [
      { op: "updateFloatingShape", target: review, params: { id: right!.id, rotation: 90 } }
    ] } });
    const proposal = await movement;
    expect(proposal.candidateText).toContain('attached to "复核" at site 1');
    expect(workbook.shapes()[2]).toEqual(line);
    expect(sdk.decidePreview(proposal.id, "approved")).toBe(true);
    await expect(moving).resolves.toMatchObject({ value: { status: "committed" } });
    expect(workbook.shapes()[2]?.anchor).not.toEqual(line?.anchor);
    await workbook.undo("undo-connected-move");
    expect(workbook.shapes()[2]).toEqual(line);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews clock bounds as time fields before publishing and undoing a PivotTable", async () => {
  const rows = [["Time", "Weight"], [0, 1], [1 / 86400, 2], [0.5, 4]];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...original.sheets[0]!, cells: rows.flatMap((values, row) => values.map((value, column) => ({
      row, column, input: { kind: "value", value }
    }))), formats: [1, 2, 3].map(row => ({ row, column: 0, format: { numberFormat: "hh:mm:ss" } })) },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const source = { sheetId: sheet, range: "A1:B4" };
    const target = { sheetId: "summary", range: "A3" };
    const dateGroups = [{ field: 0, units: ["hours", "seconds"], start: "00:00:00", end: "00:00:01" }];
    const waiting = nextPreview(sdk);
    const response = sdk.invoke({ toolName: "document_edit", operationId: "time-pivot", input: { operations: [
      { op: "setPivotTable", target, params: { name: "ClockTotals", source, dateGroups, rowFields: [0], columnFields: [],
        filters: [], values: [{ field: 1, aggregate: "sum" }] } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain("Time grouping for Time (hours, seconds from 00:00:00 through 00:00:01).");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await expect(response).resolves.toMatchObject({ value: { status: "committed", receipt: { pivotChangeCount: 1 } } });
    const result = await sdk.invoke({ toolName: "document_read", operationId: "read-time-pivot", input: { pivotTables: {} } });
    expect(result.value).toMatchObject({ pivotTables: [{ name: "ClockTotals", source, dateGroups, timeFields: [0], recordCount: 3 }] });
    const at = { sheetId: "summary", row: 3, column: 2 };
    expect(workbook.readCell(at).result).toEqual({ status: "value", value: 1 });
    expect(workbook.readCell({ ...at, row: 5 }).result).toEqual({ status: "value", value: 4 });
    expect(workbook.readCell({ ...at, row: 6 }).result).toEqual({ status: "value", value: 7 });
    await workbook.undo("undo-time-pivot");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(workbook.readCell(at).result).toEqual({ status: "value", value: null });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a PivotTable value display with the same ratios and numeric format as the worksheet", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const location = { sheetId: "summary", row: 3, column: 1 };
  try {
    const waiting = nextPreview(sdk);
    const write = sdk.invoke({ toolName: "document_edit", operationId: "pivot-percent", input: { operations: [
      { op: "setPivotTable", target: { sheetId: "summary", range: "A3" }, params: {
        name: "地区占比", source: { sheetId: sheet, range: "A1:D4" }, rowFields: [1], columnFields: [], filters: [],
        totalRow: false, values: [{ field: 2, aggregate: "sum", display: { mode: "percentOfTotal" } }]
      } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain('"应收金额" as percent of grand total');
    expect(workbook.readCell(location).result).toEqual({ status: "value", value: null });
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await write;
    expect(workbook.readCell(location).result).toEqual({ status: "value", value: 1000 / 1370 });
    expect(workbook.readFormat(location)?.numberFormat).toBe("0.00%");
    const report = await sdk.invoke({ toolName: "document_read", operationId: "read-pivot-percent", input: { pivotTables: {} } });
    expect(report.value).toMatchObject({ pivotTables: [{ totalRow: false, values: [{ display: { mode: "percentOfTotal" } }] }] });
    await workbook.undo("undo-pivot-percent");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(workbook.readCell(location).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews PivotTable calculated formulas and gives the same names and field offsets back to the assistant", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const calculatedFields = [{ name: "应收平方", formula: "=应收金额^2" }, { name: "平方上浮", formula: "=应收平方 + 10" }];
  const cell = { sheetId: "summary", row: 3, column: 1 };
  try {
    const waiting = nextPreview(sdk);
    const run = sdk.invoke({ toolName: "document_edit", operationId: "pivot-calculated", input: { operations: [
      { op: "setPivotTable", target: { sheetId: "summary", range: "A3" }, params: {
        name: "地区计算", source: { sheetId: sheet, range: "A1:D4" }, rowFields: [1], columnFields: [], filters: [],
        calculatedFields, values: [{ field: 5, aggregate: "sum" }]
      } }
    ] } });
    const preview = await waiting;
    expect(preview.candidateText).toContain("应收平方 =应收金额^2");
    expect(preview.candidateText).toContain("平方上浮 =应收平方 + 10");
    expect(workbook.readCell(cell).input).toBeNull();
    expect(sdk.decidePreview(preview.id, "approved")).toBe(true);
    await run;
    expect(workbook.readCell(cell).result).toEqual({ status: "value", value: 1000010 });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-pivot-calculated", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [{ sourceFieldCount: 4, values: [{ field: 5 }],
      calculatedFields: calculatedFields.map((field, index) => ({ ...field, field: index + 4 })) }] });
    await workbook.undo("undo-pivot-calculated");
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(workbook.readCell(cell).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a compact report and publishes its parent totals and typed labels through one approval", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const reportLayout = { form: "compact", repeatLabels: false } as const;
  const total = { sheetId: "summary", row: 8, column: 1 };
  try {
    const waiting = nextPreview(sdk);
    const request = sdk.invoke({ toolName: "document_edit", operationId: "report-layout", input: { operations: [
      { op: "setPivotTable", target: { sheetId: "summary", range: "A3" }, params: {
        name: "订单分组", source: { sheetId: sheet, range: "A1:D4" }, rowFields: [1, 0], columnFields: [], filters: [],
        values: [{ field: 2, aggregate: "sum" }], subtotals: [{ field: 1, aggregate: "automatic" }], reportLayout
      } }
    ] } });
    const review = await waiting;
    expect(review.candidateText).toContain("Use compact layout with one label per group.");
    expect(workbook.readCell(total).input).toBeNull();
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await request;
    expect(workbook.readCell(total).result).toEqual({ status: "value", value: 1370 });
    expect(workbook.readFormat({ sheetId: "summary", row: 4, column: 0 }).indent).toBe(1);
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-layout", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [{ reportLayout }] });
    await workbook.undo("undo-layout");
    expect(workbook.readCell(total).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads the collapsed items and previews native group expansion with its changed result range", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const target = { sheetId: "summary", range: "A3" };
  const id = "00000000-0000-4000-8000-000000000117";
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    await workbook.commit(workbook.prepare({ operationId: "before-fold", baseRevision: workbook.revision, commands: [{
      name: "setPivotTable", target: parseWorkbookRange("summary", "A3"), params: { id, name: "地区订单", rowFields: [1, 0], columnFields: [],
        source: { sheetId: sheet, range: "A1:D4" }, values: [{ field: 2, aggregate: "sum" }], filters: [],
        subtotals: [{ field: 1, aggregate: "automatic" }] }
    }] }).id);
    const before = workbook.revision;
    const waiting = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "review-fold", input: { operations: [
      { op: "setPivotItemExpanded", target, params: { id, field: 1, item: "华东", expanded: false } }
    ] } });
    const review = await waiting;
    expect(workbook.revision).toBe(before);
    expect(review.candidateText).toContain("Collapsed groups in 地区 (1 item).");
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-fold", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [{ id, output: { range: "A3:C7" },
      showExpandCollapse: true, collapsedItems: [{ field: 1, count: 1, items: ["华东"] }] }] });
    expect(workbook.readCell({ sheetId: "summary", row: 5, column: 0 }).result).toMatchObject({ value: "华东" });
    expect(workbook.readCell({ sheetId: "summary", row: 5, column: 2 }).result).toMatchObject({ value: 370 });
    await workbook.undo("undo-ai-fold");
    expect(workbook.pivotTables()[0]?.collapsedItems).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("previews and publishes PivotTable result captions and separators through the workbook command", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const reportPresentation = { blankRows: true, empty: { enabled: true, text: "待补" }, error: { enabled: true, text: "复核" } };
  try {
    const waiting = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "review-report-display", input: { operations: [
      { op: "setPivotTable", target: { sheetId: "summary", range: "A3" }, params: {
        name: "账款复核", source: { sheetId: sheet, range: "A1:D4" }, rowFields: [1, 0], columnFields: [], filters: [],
        values: [{ field: 2, aggregate: "sum" }, { field: 4, aggregate: "sum" }],
        calculatedFields: [{ name: "比值", formula: "=应收金额/(已收金额-已收金额)" }], reportPresentation
      } }
    ] } });
    const review = await waiting;
    expect(review.candidateText).toContain('A3:D9');
    expect(review.candidateText).toContain('Insert blank rows after parent row groups.');
    expect(review.candidateText).toContain('Display error values as "复核".');
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-report-display", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [{ reportPresentation, output: { range: "A3:D9" } }] });
    expect(workbook.readCell({ sheetId: "summary", row: 3, column: 3 }).result).toMatchObject({ value: "复核" });
    expect(workbook.readCell({ sheetId: "summary", row: 4, column: 3 }).input).toBeNull();
    await workbook.undo("undo-report-display");
    expect(workbook.pivotTables()).toHaveLength(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("exposes and reviews native PivotTable field filters without touching source rows", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: "summary", range: "A3" };
  const id = "00000000-0000-4000-8000-000000000118";
  try {
    await workbook.commit(workbook.prepare({ operationId: "before-axis-filter", baseRevision: workbook.revision, commands: [{
      name: "setPivotTable", target: parseWorkbookRange("summary", "A3"), params: { id, name: "地区订单", rowFields: [1], columnFields: [],
        source: { sheetId: sheet, range: "A1:D4" }, values: [{ field: 2, aggregate: "sum" }], filters: [] }
    }] }).id);
    const before = workbook.revision;
    const waiting = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "review-axis-filter", input: { operations: [
      { op: "setPivotFieldSettings", target, params: { id, field: 1, filter: { kind: "members", mode: "include", items: ["华东"] }, sort: "desc" } }
    ] } });
    const review = await waiting;
    expect(workbook.revision).toBe(before);
    expect(review.candidateText).toContain('Keep 1 selected member of "地区" (华东).');
    expect(review.candidateText).toContain('Sort "地区" descending by label.');
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-axis-filter", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [{ id, output: { range: "A3:B5" },
      fieldSettings: [{ field: 1, filter: { kind: "members", mode: "include", items: ["华东"], count: 1 }, sort: "desc" }] }] });
    expect(workbook.readCell({ sheetId: "summary", row: 4, column: 1 }).result).toMatchObject({ value: 370 });
    expect(workbook.readCell({ sheetId: sheet, row: 1, column: 2 }).result).toMatchObject({ value: 1000 });
    await workbook.undo("undo-axis-filter");
    expect(workbook.pivotTables()[0]?.fieldSettings).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("stages a new PivotTable and its unplaced source filter in one review", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: "summary", range: "A3" };
  const id = "00000000-0000-4000-8000-000000000130";
  const filter = { kind: "members", mode: "include", items: [200, null] } as const;
  try {
    const waiting = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "review-source-members", input: { operations: [
      { op: "setPivotTable", target, params: { id, name: "地区待回款", rowFields: [1], columnFields: [], filters: [],
        source: { sheetId: sheet, range: "A1:D4" }, values: [{ field: 2, aggregate: "sum" }] } },
      { op: "setPivotFieldSettings", target, params: { id, field: 3, filter } }
    ] } });
    const review = await Promise.race([waiting, result.then(() => undefined)]);
    expect(workbook.pivotTables()).toHaveLength(0);
    expect(review?.candidateText).toContain('Keep 2 selected members of "已收金额" (200, (blank)).');
    expect(sdk.decidePreview(review!.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "read-source-members", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [{ id, output: { range: "A3:B5" }, rowFields: [1], columnFields: [], filters: [],
      fieldSettings: [{ field: 3, filter: { ...filter, count: 2 } }] }] });
    expect(workbook.readCell({ sheetId: "summary", row: 4, column: 1 }).result).toMatchObject({ value: 370 });
    await workbook.undo("undo-report-and-source-filter");
    expect(workbook.pivotTables()).toHaveLength(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a slicer placement and filters both connected reports with the workbook commands", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const id = "00000000-0000-4000-8000-000000000140", second = "00000000-0000-4000-8000-000000000141";
  const target = { sheetId: "summary", range: "A3" };
  const filter = { kind: "members", mode: "include", items: ["华东"] };
  try {
    const layout = { rowFields: [1], columnFields: [], source: { sheetId: sheet, range: "A1:D4" }, values: [{ field: 2, aggregate: "sum" }], filters: [] };
    await workbook.commit(workbook.prepare({ operationId: "two-slicer-reports", baseRevision: workbook.revision, commands: [
      { name: "setPivotTable", target: parseWorkbookRange("summary", "A3"), params: { ...layout, name: "一组回款", id } },
      { name: "setPivotTable", target: parseWorkbookRange("summary", "D3"), params: { ...layout, name: "二组回款", id: second } }
    ] }).id);
    const revision = workbook.revision, waiting = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "connect-and-filter", input: { operations: [
      { op: "setPivotSlicer", target: { sheetId: "summary", range: "H2:J14" }, params: { id, field: 1, reports: [second] } },
      { op: "setPivotFieldSettings", target, params: { id, field: 1, filter } }
    ] } });
    const review = await Promise.race([waiting, result.then(() => undefined)]);
    expect(workbook.revision).toBe(revision);
    expect(review?.candidateText).toContain('Add slicer for "地区"');
    expect(review?.candidateText).toContain("H2:J14 linked to 2 PivotTables.");
    expect(sdk.decidePreview(review!.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });
    const read = await sdk.invoke({ toolName: "document_read", operationId: "inspect-slicer", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [
      { id, slicers: [{ field: 1, reportIds: [id, second], views: [{ sheetId: "summary", range: "H2:J14" }] }] },
      { id: second, fieldSettings: [{ field: 1, filter }] }
    ] });
    for (const column of [1, 4]) expect(workbook.readCell({ sheetId: "summary", row: 4, column }).result).toMatchObject({ value: 370 });
    await workbook.undo("undo-slicer");
    expect(workbook.pivotTables()[0]?.slicers).toBeUndefined();
    for (const column of [1, 4]) expect(workbook.readCell({ sheetId: "summary", row: 5, column }).result).toMatchObject({ value: 1370 });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("uses value-area indexes for measured PivotTable edits and reviews the actual summary before publishing", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const target = { sheetId: "summary", range: "A3" };
  const id = "00000000-0000-4000-8000-000000000119";
  const measures = [{ field: 2, aggregate: "sum", caption: "应收合计" }, { field: 3, aggregate: "sum", caption: "已收合计" }] as const;
  const filter = { kind: "value", measure: 1, operator: "greaterThan", first: 200 } as const;
  const sort = { direction: "desc", measure: 0 } as const;
  try {
    await workbook.commit(workbook.prepare({ operationId: "prepare-value-filter-report", baseRevision: workbook.revision, commands: [{
      name: "setPivotTable", target: parseWorkbookRange("summary", "A3"), params: {
        id, name: "地区回款", rowFields: [1], columnFields: [], source: { sheetId: sheet, range: "A1:D4" }, values: measures, filters: []
      }
    }] }).id);
    const read = await sdk.invoke({ toolName: "document_read", operationId: "inspect-value-filter-measures", input: { pivotTables: {} } });
    expect(read.value).toMatchObject({ pivotTables: [{ id,
      values: [{ index: 0, ...measures[0] }, { index: 1, ...measures[1] }] }] });
    const before = workbook.revision;
    const waiting = nextPreview(sdk);
    const result = sdk.invoke({ toolName: "document_edit", operationId: "review-value-filter", input: { operations: [
      { op: "setPivotFieldSettings", target, params: { id, field: 1, filter, sort } }
    ] } });
    const review = await waiting;
    expect(workbook.revision).toBe(before);
    expect(review.candidateText).toContain('Filter "地区" where "已收合计" is greater than 200.');
    expect(review.candidateText).toContain('Sort "地区" descending by "应收合计".');
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });
    const checked = await sdk.invoke({ toolName: "document_read", operationId: "inspect-published-value-filter", input: { pivotTables: {} } });
    expect(checked.value).toMatchObject({ pivotTables: [{ id, output: { range: "A3:C5" }, fieldSettings: [{ field: 1, filter, sort }] }] });
    expect(workbook.readCell({ sheetId: "summary", row: 3, column: 0 }).result).toMatchObject({ value: "华南" });
    expect(workbook.readCell({ sheetId: "summary", row: 4, column: 1 }).result).toMatchObject({ value: 1000 });
    expect(workbook.readCell({ sheetId: sheet, row: 2, column: 3 }).result).toMatchObject({ value: 200 });
    await workbook.undo("undo-reviewed-value-filter");
    expect(workbook.pivotTables()[0]?.fieldSettings).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews a dashboard with all of its source bindings, publishes the same commands and undoes the board", async () => {
  const orders = original.sheets[0]!;
  const headers = ["订单号", "地区", "应收金额", "已收金额"];
  const workbook = await openWorkbook({ ...original, sheets: [
    { ...orders, cells: [...headers.map((value, column) => ({ row: 0, column, input: { kind: "value" as const, value } })), ...orders.cells] },
    original.sheets[1]!
  ] }, { calculation: openUniverWorkbookCalculation });
  let activeWorksheetId = sheet;
  const sdk = createQuireAiWorkbookSdk(workbook, { activeWorksheetId: () => activeWorksheetId, authorizationMode: () => "request-approval" });
  const source = { sheetId: sheet, range: "A1:D4" };
  const measure = { kind: "field", field: 2, aggregate: "sum" };
  const edit = { toolName: "document_edit", input: { operations: [
    { op: "createDashboard", target: { sheetId: sheet, range: "A1" }, params: {
      name: "回款概览", backgroundImage: "dunes", components: [
        { kind: "metric", title: "应收合计", source, measure },
        { kind: "chart", title: "地区应收", source, chartType: "column", category: 1, subtotal: true,
          measures: [{ ...measure, plot: { type: "column", axis: "primary" } }] }
      ]
    } }
  ] } } as const;
  try {
    const rejected = nextPreview(sdk);
    const request = sdk.invoke({ ...edit, operationId: "review-rejected-board" });
    expect(sdk.decidePreview((await rejected).id, "rejected")).toBe(true);
    await request;
    expect(workbook.revision).toBe(0);

    const waiting = nextPreview(sdk);
    const result = sdk.invoke({ ...edit, operationId: "review-live-board" });
    const review = await waiting;
    expect(review.candidateText).toContain('Create dashboard "回款概览" on "回款概览" with 2 components.');
    expect(review.candidateText).toContain('metric "应收合计" from 订单!A1:D4');
    expect(review.candidateText).toContain('column chart "地区应收" from 订单!A1:D4');
    expect(review.candidateText).toContain("Background image dunes.");
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await expect(result).resolves.toMatchObject({ value: { status: "committed" } });

    const read = await sdk.invoke({ toolName: "document_read", operationId: "inspect-board", input: { dashboards: {} } });
    expect(read.value).toMatchObject({ dashboardCount: 1, dashboards: [{ name: "回款概览", settings: { backgroundImage: "dunes" }, components: [
      { title: "应收合计", source }, { title: "地区应收", source }
    ] }] });
    const boardSheet = workbook.worksheets().find(item => item.dashboard)!;
    activeWorksheetId = boardSheet.id;
    const captured = sdk.captureRequest();
    activeWorksheetId = sheet;
    expect(sdk.describeRequest?.(captured.id)).toContain('Selected dashboard "回款概览"');
    expect(sdk.describeRequest?.(captured.id)).toContain(JSON.stringify({ sheetId: boardSheet.id, range: "A1" }));
    sdk.releaseRequest(captured.id);
    const directory = await sdk.invoke({ toolName: "document_read", operationId: "find-dashboard-in-directory", input: {} });
    expect(directory.value).toMatchObject({ sheets: expect.arrayContaining([{ sheetId: boardSheet.id, name: "回款概览",
      dashboardComponents: 2, usedRange: null, ref: null }]) });
    expect(readWorkbookDashboard(boardSheet.dashboard!, { read: workbook.readCell }).map(card => card.data)).toMatchObject([
      { kind: "metric", value: 1370 },
      { kind: "chart", categories: ["华南", "华东"], series: [{ values: [1000, 370] }] }
    ]);
    const clearing = nextPreview(sdk);
    const cleared = sdk.invoke({ toolName: "document_edit", operationId: "clear-board-background", input: { operations: [
      { op: "updateDashboard", target: { sheetId: boardSheet.id, range: "A1" }, params: { backgroundImage: null } }
    ] } });
    const clearReview = await clearing;
    expect(clearReview.candidateText).toContain("Remove background image.");
    expect(sdk.decidePreview(clearReview.id, "approved")).toBe(true);
    await expect(cleared).resolves.toMatchObject({ value: { status: "committed" } });
    expect(workbook.worksheets().find(item => item.dashboard)?.dashboard?.backgroundImage).toBeNull();
    await workbook.undo("undo-cleared-background");
    expect(workbook.worksheets().find(item => item.dashboard)?.dashboard?.backgroundImage).toBe("dunes");
    await workbook.undo("undo-approved-dashboard");
    expect(workbook.worksheets().every(item => !item.dashboard)).toBe(true);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reviews saved filter and sort settings without rearranging the source worksheet", async () => {
  const range = parseWorkbookRange(sheet, "A1:D4");
  const workbook = await openWorkbook({ ...original, sheets: original.sheets.map(item => item.id !== sheet ? item : {
    ...item, autoFilter: { range, columns: [], hiddenRows: [] }
  }) });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  try {
    const help = await sdk.invoke({ toolName: "document_help", operationId: "named-view-help", input: { names: ["setWorksheetNamedView"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "setWorksheetNamedView", effect: "write" }] });
    const reviewReady = nextPreview(sdk);
    const proposed = sdk.invoke({ toolName: "document_edit", operationId: "save-ai-view", input: { operations: [
      { op: "setWorksheetNamedView", target: { sheetId: sheet, range: "A1" },
        params: { action: "save", name: "华东订单", filters: [{ range: "A1:D4", columns: [
          { column: "B", rule: { kind: "values", values: ["华东"], blanks: false } }
        ], sort: { keys: [{ column: "B", direction: "asc" }, { column: "D", direction: "desc" }] } }] } }
    ] } });
    const review = await reviewReady;
    expect(review.candidateText).toContain('Save named sheet view "华东订单"');
    expect(review.candidateText).toContain("column B ascending, column D descending");
    expect(workbook.worksheetView(sheet).namedViews).toBeUndefined();
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect((await proposed).value).toMatchObject({ status: "committed", receipt: { changedCells: 0 } });
    const list = await sdk.invoke({ toolName: "document_read", operationId: "list-views", input: { namedViews: { sheetId: sheet, limit: 1 } } });
    expect(list.value).toMatchObject({ namedViewCount: 1, nextOffset: null, namedViews: [
      { id: expect.any(String), name: "华东订单", filters: [{ range: "A1:D4", filteredColumns: ["B"],
        sort: { keys: [{ column: "B", direction: "asc" }, { column: "D", direction: "desc" }] } }] }
    ] });
    expect(workbook.filteredRows(sheet)).toEqual([]);
    await workbook.undo("undo-ai-view");
    expect(workbook.worksheetView(sheet).namedViews).toBeUndefined();
  } finally { sdk.destroy(); await workbook.close(); }
});

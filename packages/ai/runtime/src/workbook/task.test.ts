import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import type { QuireDocumentPreview, QuireDocumentSdk } from "../document-sdk/types";
import { createQuireAiWorkbookSdk } from "./index";

const sheetId = "orders";
const seed: WorkbookSnapshot = { id: "scoped-workbook", name: "Orders", version: 1, revision: 0, sheets: [
  { id: sheetId, name: "订单", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 8 } },
    { row: 1, column: 0, input: { kind: "value", value: 9 } },
    { row: 2, column: 0, input: { kind: "value", value: 100 } },
    { row: 0, column: 1, input: { kind: "value", value: "0008" } }
  ] },
  { id: "elsewhere", name: "其他表", cells: [{ row: 0, column: 0, input: { kind: "value", value: 500 } }] }
] };

/** @param sdk - Connected task SDK. @returns Its next candidate for explicit user approval. */
function nextReview(sdk: QuireDocumentSdk): Promise<QuireDocumentPreview> {
  return new Promise(resolve => {
    const unsubscribe = sdk.subscribe(event => {
      if (event.type !== "preview") return;
      unsubscribe();
      resolve(event.preview);
    });
  });
}

it("analyzes only data from the captured range and does not advertise document edits", async () => {
  const workbook = await openWorkbook(seed);
  const source = parseWorkbookRange(sheetId, "A1:B2");
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "analysis", source, revision: 0 } });
  try {
    const requestId = sdk.captureRequest().id;
    expect(sdk.tools(requestId).map(tool => tool.name)).toEqual(["document_read", "document_help"]);
    expect(sdk.describeRequest?.(requestId)).not.toContain("其他表");
    const catalog = await sdk.invoke({ requestId, toolName: "document_read", operationId: "scope", input: {} });
    expect(catalog.value).toMatchObject({ source: { sheetId, sheet: "订单", range: "A1:B2" }, revision: 0 });
    expect(catalog.summary).not.toContain("其他表");
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "subtotal", input: { query: {
      op: "aggregate", target: { sheetId, range: "A1:A2" }, params: { column: "A", op: "sum" }
    } } });
    expect(read.value).toMatchObject({ value: 17, source: { sheet: "订单", range: "A1:A2" } });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "outside-rows", input: { range: "A1:A3" } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "outside-column", input: { query: {
      op: "aggregate", target: { sheetId, range: "A1:A2" }, params: { column: "C", op: "sum" }
    } } })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "outside-sheet", input: { sheetId: "elsewhere", range: "A1" } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("uses only the accepted analysis data for native charts and requires one approval", async () => {
  let protectPosition = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: ranges => !protectPosition || ranges.every(range => range.startColumn < 9) });
  const initialSheets = workbook.snapshot().sheets;
  const source = parseWorkbookRange(sheetId, "A1:B2");
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "analysis", source, revision: 0, allowChartCreation: true },
    stageEdits: true, authorizationMode: () => "full-access" });
  try {
    const requestId = sdk.captureRequest().id;
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "chart-catalog", input: { names: ["createChart", "setCells", "deleteChart"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "createChart" }], unknown: ["setCells", "deleteChart"] });
    const categories = { sheetId, range: "B1:B2" }, values = { sheetId, range: "A1:A2" }, nameCell = { sheetId, range: "B1" };
    const chart = { type: "column", title: "订单金额", position: { from: { cell: "J2" }, to: { cell: "P16" } },
      binding: { categories, series: [{ nameCell, values }] } };
    /** @param id - Call identity. @param params - Proposed chart. @param target - Source rectangle.
     * @returns The result of checking and staging the proposal. */
    function propose(id: string, params: object, target = { sheetId, range: "A1:B2" }) {
      return sdk.invoke({ requestId, toolName: "document_edit", operationId: id, input: { operations: [{ op: "createChart", target, params }] } });
    }
    await expect(propose("outside-source", chart, { sheetId, range: "A1:B3" })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(propose("outside-categories", { ...chart, binding: { ...chart.binding, categories: { sheetId, range: "B2:B3" } } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    await expect(propose("outside-values", { ...chart, binding: { ...chart.binding, series: [{ values: { sheetId, range: "A2:A3" } }] } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    await expect(propose("outside-x-values", { ...chart, type: "scatter",
      binding: { series: [{ values, xValues: { sheetId, range: "A2:A3" } }] } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    await expect(propose("outside-name", { ...chart, binding: { ...chart.binding, series: [{ values, nameCell: { sheetId: "elsewhere", range: "A1" } }] } }))
      .rejects.toMatchObject({ code: "permission-denied" });

    protectPosition = false;
    await expect(propose("authorized-chart", chart)).resolves.toMatchObject({ value: { status: "staged", changedCells: 0, chartChangeCount: 1 } });
    const awaiting = nextReview(sdk);
    const finished = sdk.finishRequest!(requestId, new AbortController().signal).catch((error: unknown) => error);
    const review = await awaiting;
    expect(review.changes).toMatchObject([{ kind: "inserted", section: "订单!J2:O15", objects: [{ after: { source: {
      kind: "workbook-chart", revision: 0, data: { categories: ["0008", ""], series: [{ name: "0008", values: [8, 9] }] }
    } } }] }]);
    expect(workbook.charts()).toEqual([]);
    protectPosition = true;
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect(await finished).toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);

    protectPosition = false;
    const retry = sdk.captureRequest().id;
    await sdk.invoke({ requestId: retry, toolName: "document_edit", operationId: "retry-chart", input: {
      operations: [{ op: "createChart", target: { sheetId, range: "A1:B2" }, params: chart }]
    } });
    const approved = nextReview(sdk);
    const publishing = sdk.finishRequest!(retry, new AbortController().signal).catch((error: unknown) => error);
    expect(sdk.decidePreview((await approved).id, "approved")).toBe(true);
    expect(await publishing).toBeUndefined();
    expect(workbook.charts()).toMatchObject([{ title: "订单金额", anchor: { sheetId, from: { row: 1, column: 9 } } }]);
    expect(workbook.snapshot().sheets).toEqual(initialSheets);
    await workbook.undo("undo-scoped-chart");
    expect(workbook.charts()).toEqual([]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("limits summary reports to the captured analysis data and new worksheets", async () => {
  const workbook = await openWorkbook(seed);
  const source = parseWorkbookRange(sheetId, "A1:B2");
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "analysis", source, revision: 0, allowReportCreation: true } });
  try {
    const requestId = sdk.captureRequest().id;
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "report-catalog",
      input: { names: ["createSummaryReport", "createForecastReport", "createChart", "setCells"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "createSummaryReport" }], unknown: ["createForecastReport", "createChart", "setCells"] });
    const params = { name: "汇总结果", headers: 0, valueColumns: ["A"], metrics: ["sum"] };
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "outside-report-range", input: {
      operations: [{ op: "createSummaryReport", target: { sheetId, range: "A1:B3" }, params }]
    } })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "outside-report-columns", input: {
      operations: [{ op: "createSummaryReport", target: { sheetId, range: "A1:B2" }, params: { ...params, columns: ["A", "C"] } }]
    } })).rejects.toMatchObject({ code: "invalid-input" });
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("limits forecast proposals to their authorized worksheet and rejects a revoked approval", async () => {
  let writable = true;
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: sheetId, name: "历史", cells: [
    [1, 10], [2, 20], [3, 30]
  ].flatMap((cells, row) => cells.map((value, column) => ({ row, column, input: { kind: "value", value } }))) }] },
  { authorizeWrite: ranges => writable && ranges.every(range => range.sheetId !== sheetId) });
  const source = parseWorkbookRange(sheetId, "A1:B2");
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "analysis", source, revision: 0, allowForecastCreation: true } });
  try {
    const requestId = sdk.captureRequest().id;
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "forecast-catalog",
      input: { names: ["createForecastReport", "createChart", "createSummaryReport"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "createForecastReport" }], unknown: ["createChart", "createSummaryReport"] });
    /** @param operationId - Logical tool call. @param range - Exact source. @returns The result after native approval. */
    function propose(operationId: string, range: string) {
      return sdk.invoke({ requestId, toolName: "document_edit", operationId, input: { operations: [
        { op: "createForecastReport", target: { sheetId, range }, params: { timeColumn: "A", valueColumn: "B", headers: 0 } }
      ] } });
    }
    await expect(propose("forecast-outside", "A1:B3")).rejects.toMatchObject({ code: "permission-denied" });
    const awaiting = nextReview(sdk);
    const pending = propose("forecast-allowed", "A1:B2").catch((error: unknown) => error);
    const review = await awaiting;
    expect(review.changes).toMatchObject([{ kind: "inserted", section: "线性预测!A1:D9", objects: [{ label: "线性预测" }] }]);
    expect(workbook.worksheets()).toHaveLength(1);
    expect(workbook.charts()).toEqual([]);
    writable = false;
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect(await pending).toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("limits AI fill to literal writes to initially blank destinations and always reviews the whole draft", async () => {
  const workbook = await openWorkbook(seed);
  const source = parseWorkbookRange(sheetId, "A1:B3");
  const destination = parseWorkbookRange(sheetId, "B1:B3");
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "fill", source, destination, revision: 0 },
    stageEdits: true, authorizationMode: () => "full-access" });
  try {
    const requestId = sdk.captureRequest().id;
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "catalog", input: { names: ["setCells", "deleteRows", "evaluateEdit"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "setCells" }], unknown: ["deleteRows", "evaluateEdit"] });
    /** @param id - Call identity. @param range - Candidate address. @param params - Model-authored parameters.
     * @returns One candidate draft step. */
    function edit(id: string, range: string, params: object) {
      return sdk.invoke({ requestId, toolName: "document_edit", operationId: id, input: { operations: [{ op: "setCells", target: { sheetId, range }, params }] } });
    }
    await expect(edit("overwrite", "B1", { value: "wrong" })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(edit("outside", "C1", { value: "outside" })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(edit("formula", "B2", { formula: "=1+1" })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(edit("empty", "B2", { cells: [[null]] })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(edit("fill", "B2:B3", { cells: [[{ kind: "value", value: "0009" }], [{ kind: "value", value: "0100" }]] }))
      .resolves.toMatchObject({ value: { status: "staged", changedCells: 2 } });
    const preview = nextReview(sdk);
    const finished = sdk.finishRequest!(requestId, new AbortController().signal).catch((error: unknown) => error);
    const review = await preview;
    expect(review.candidateText).toMatch(/订单!B2\s+"0009"/u);
    expect(review.candidateText).toMatch(/订单!B3\s+"0100"/u);
    expect(workbook.readCell({ sheetId, row: 1, column: 1 }).input).toBeNull();
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect(await finished).toBeUndefined();
    expect(workbook.readCell({ sheetId, row: 1, column: 1 }).input).toEqual({ kind: "value", value: "0009" });
    expect(workbook.readCell({ sheetId, row: 0, column: 1 }).input).toEqual({ kind: "value", value: "0008" });
    expect(() => sdk.captureRequest()).toThrow(expect.objectContaining({ code: "stale-revision" }));
    await workbook.undo("undo-scoped-fill");
    expect(workbook.readCell({ sheetId, row: 2, column: 1 }).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("keeps a scoped AI fill bound to its revision even when a later tool call omits a request ID", async () => {
  const workbook = await openWorkbook(seed);
  const source = parseWorkbookRange(sheetId, "A1:B2"), destination = parseWorkbookRange(sheetId, "B2");
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "fill", source, destination, revision: 0 } });
  try {
    const awaiting = nextReview(sdk);
    const pending = sdk.invoke({ toolName: "document_edit", operationId: "draft", input: { operations: [{
      op: "setCells", target: { sheetId, range: "B2" }, params: { value: "model" }
    }] } }).catch((error: unknown) => error);
    const review = await awaiting;
    const candidate = workbook.prepare({ operationId: "manual", baseRevision: 0,
      commands: [{ name: "setCells", target: destination, params: { value: "author" } }] });
    await workbook.commit(candidate.id);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect(await pending).toMatchObject({ code: "stale-revision" });
    await expect(sdk.invoke({ toolName: "document_read", operationId: "stale-scope", input: { range: "A1" } }))
      .rejects.toMatchObject({ code: "stale-revision" });
    expect(workbook.readCell({ sheetId, row: 1, column: 1 }).input).toEqual({ kind: "value", value: "author" });
  } finally { sdk.destroy(); await workbook.close(); }
});

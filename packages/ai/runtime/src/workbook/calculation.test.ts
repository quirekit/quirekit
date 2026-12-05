import { openWorkbook, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { expect, it } from "vitest";
import type { QuireDocumentPreview } from "../document-sdk/types";
import { createQuireAiWorkbookSdk } from "./sdk";

const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "iteration-review", name: "成本模型",
  sheets: [{ id: "model", name: "成本", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=(A1+4)/2" } }
  ] }]
};

it("reads a saved external result and uses it in a revision-bound workbook trial calculation", async () => {
  const formula = '=_wpsfn.WPSAI.TRANSLATE(A2,"英语")';
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "model", name: "成本", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula, externalResult: { status: "value", value: "Paid" } } },
    { row: 1, column: 0, input: { kind: "value", value: "已支付" } }
  ] }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "full-access" });
  const { id: requestId } = sdk.captureRequest();
  try {
    const lookup = await sdk.invoke({ requestId, toolName: "document_read", operationId: "saved-result", input: { sheetId: "model", range: "A1" } });
    expect(lookup.value).toMatchObject({ cells: [{ address: "A1", formula, value: "Paid", resultSource: "external-cache" }] });
    const trial = await sdk.invoke({ requestId, toolName: "document_read", operationId: "formula-trial", input: {
      query: { op: "evaluateEdit", target: { sheetId: "model", range: "B1" }, params: {
        operations: [{ op: "setCells", target: { sheetId: "model", range: "B1" }, params: { formula: "=LEN(A1)" } }], read: { op: "readRange" }
      } }
    } });
    expect(trial.value).toMatchObject({ status: "evaluated", result: { cells: [{ value: 4 }] } });
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads and previews iteration as workbook settings, publishes after approval, and undoes it", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const address = { sheetId: "model", row: 0, column: 0 };
  const original = workbook.readCell(address);
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "full-access" });
  const { id: requestId } = sdk.captureRequest();
  const reviews: QuireDocumentPreview[] = [];
  const unsubscribe = sdk.subscribe(event => { if (event.type === "preview") reviews.push(event.preview); });
  const settings = { iterativeCalculation: true, maxIterations: 16, maxChange: 0.001 };
  const operations = [{ op: "setWorkbookCalculation", target: "workbook", params: settings }];
  try {
    await expect(sdk.invoke({ requestId, toolName: "document_help", operationId: "iteration-help", input: { names: ["setWorkbookCalculation"] } }))
      .resolves.toMatchObject({ value: { entries: [{ name: "setWorkbookCalculation", target: "workbook", risk: "policy" }] } });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "wrong-scope",
      input: { operations: [{ op: "setCells", target: "workbook", params: { value: 4 } }] } }))
      .rejects.toMatchObject({ code: "invalid-input" });
    const evaluation = await sdk.invoke({ requestId, toolName: "document_read", operationId: "try-iteration", input: {
      query: { op: "evaluateEdit", target: { sheetId: "model", range: "A1" }, params: { operations, read: { op: "readRange" } } }
    } });
    expect(evaluation.value).toMatchObject({ status: "evaluated", baseRevision: 0,
      result: { cells: [{ value: expect.closeTo(4, 2) }] } });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "stage-iteration",
      input: { operations } }))
      .resolves.toMatchObject({ value: { status: "staged", changedCells: 0 } });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "read-iteration-draft", input: {} }))
      .resolves.toMatchObject({ value: { status: "staged", calculationSettings: settings } });
    expect(workbook.readCell(address)).toEqual(original);
    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => reviews.length).toBe(1);
    expect(reviews[0]).toMatchObject({ target: { kind: "workbook" }, sourceDocument: { ranges: [], calculationSettings: { iterativeCalculation: false } },
      candidateDocument: { calculationSettings: settings }, candidateText: expect.stringContaining("16 rounds") });
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(reviews[0]!.id, "approved")).toBe(true);
    await pending;
    expect(workbook.revision).toBe(1);
    expect(workbook.calculationSettings()).toEqual(settings);
    expect(workbook.readCell(address).result).toMatchObject({ status: "value", value: expect.closeTo(4, 2) });
    expect(sdk.getOperation("stage-iteration")).toMatchObject({ committed: true });
    await workbook.undo("undo-approved-iteration");
    expect(workbook.readCell(address)).toEqual(original);
  } finally { unsubscribe(); sdk.destroy(); await workbook.close(); }
});

it("previews the rounded values of a displayed-precision policy before publishing", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "model", name: "成本", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 1.2367 } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=A1*100" } }
  ], formats: [{ row: 0, column: 0, format: { numberFormat: "0.00" } }] }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "full-access" });
  const { id: requestId } = sdk.captureRequest();
  const reviews: QuireDocumentPreview[] = [];
  const unsubscribe = sdk.subscribe(event => { if (event.type === "preview") reviews.push(event.preview); });
  const operations = [{ op: "setWorkbookCalculationPrecision", target: "workbook", params: { precisionAsDisplayed: true } }];
  const input = { sheetId: "model", row: 0, column: 0 };
  const calculated = { ...input, column: 1 };
  try {
    await expect(sdk.invoke({ requestId, toolName: "document_help", operationId: "precision-help",
      input: { names: ["setWorkbookCalculationPrecision"] } }))
      .resolves.toMatchObject({ value: { entries: [{ name: "setWorkbookCalculationPrecision", target: "workbook", risk: "policy" }] } });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "stage-precision", input: { operations } }))
      .resolves.toMatchObject({ value: { status: "staged", precisionAsDisplayed: true, changedCells: 1 } });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "precision-review",
      input: { sheetId: "model", range: "A1:B1" } }))
      .resolves.toMatchObject({ value: { cells: [{ value: 1.24 }, { value: 124 }] } });
    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => reviews.length).toBe(1);
    expect(reviews[0]).toMatchObject({ target: { kind: "workbook" }, sourceText: expect.stringContaining("1.2367"),
      candidateText: expect.stringContaining("displayed precision"), candidateDocument: { calculationSettings: { precisionAsDisplayed: true } } });
    expect(workbook.readCell(input).input).toEqual({ kind: "value", value: 1.2367 });
    expect(sdk.decidePreview(reviews[0]!.id, "approved")).toBe(true);
    await pending;
    expect(workbook.readCell(input).input).toEqual({ kind: "value", value: 1.24 });
    expect(workbook.readCell(calculated).result).toEqual({ status: "value", value: 124 });
    await workbook.undo("undo-precision");
    expect(workbook.readCell(input).input).toEqual({ kind: "value", value: 1.2367 });
    expect(workbook.readCell(calculated).result).toMatchObject({ status: "value", value: expect.closeTo(123.67, 7) });
  } finally { unsubscribe(); sdk.destroy(); await workbook.close(); }
});

it("approves the exact result of a private worksheet recalculation and leaves other worksheets alone", async () => {
  const address = { sheetId: "model", row: 0, column: 0 };
  const outside = { sheetId: "report", row: 0, column: 0 };
  const input = { kind: "formula", formula: "=RAND()" } as const;
  const workbook = await openWorkbook({ ...seed, sheets: [
    { id: "model", name: "成本", cells: [{ row: 0, column: 0, input }] },
    { id: "report", name: "报告", cells: [{ row: 0, column: 0, input }] }
  ], formulaResults: [
    { ...address, result: { status: "value", value: 0.1 } },
    { ...outside, result: { status: "value", value: 0.2 } }
  ] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const reviews: QuireDocumentPreview[] = [];
  sdk.subscribe(event => { if (event.type === "preview") reviews.push(event.preview); });
  try {
    const description = sdk.tools(requestId).find(tool => tool.name === "document_edit")?.description;
    expect(description).toContain('"op":"recalculate","target":"workbook","params":{"sheetId":"worksheet-id"}');
    expect(description).toContain('"op":"recalculate","target":"workbook","params":{}');
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "private-calculation", input: {
      operations: [{ op: "recalculate", target: "workbook", params: { sheetId: "model" } }]
    } })).resolves.toMatchObject({ value: { status: "staged", changedCells: 0,
      recalculation: { sheetId: "model", formulaCount: 1 } } });
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "private-result", input: { sheetId: "model", range: "A1" } });
    expect(read.value).toMatchObject({ status: "staged", cells: [{ value: expect.any(Number) }] });
    const { cells: [{ value }] } = read.value as { cells: [{ value: number }] };
    expect(value).not.toBe(0.1);
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 0.1 });
    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => reviews.length).toBe(1);
    expect(reviews[0]).toMatchObject({ target: { kind: "worksheet" },
      candidateText: expect.stringContaining('"成本"'), candidateDocument: { recalculation: { sheetId: "model", formulaCount: 1 } } });
    expect(sdk.decidePreview(reviews[0]!.id, "approved")).toBe(true);
    await pending;
    expect(workbook.readCell(address).result).toEqual({ status: "value", value });
    expect(workbook.readCell(outside).result).toEqual({ status: "value", value: 0.2 });
    await workbook.undo("undo-private-calculation");
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 0.1 });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("discloses manual calculation lag and approves the calculated automatic mode through the same command", async () => {
  const address = { sheetId: "model", row: 0, column: 1 };
  const workbook = await openWorkbook({ ...seed, formulaPendingRevision: 0,
    calculationSettings: { mode: "manual", iterativeCalculation: false, maxIterations: 100, maxChange: 0.001 },
    sheets: [{ id: "model", name: "成本", cells: [
      { row: 0, column: 0, input: { kind: "value", value: 15 } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=A1*2" } }
    ] }], formulaResults: [{ ...address, result: { status: "value", value: 20 } }]
  }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const previews: QuireDocumentPreview[] = [];
  sdk.subscribe(event => { if (event.type === "preview") previews.push(event.preview); });
  const input = { sheetId: "model", range: "B1" };
  try {
    expect(workbook.calculationSettings().recalculateBeforeSave).toBe(false);
    const known = await sdk.invoke({ requestId, toolName: "document_read", operationId: "manual-output", input });
    expect(known.value).toMatchObject({ calculationPending: true, cells: [{ value: 20 }] });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "evaluate-manual", input: {
      query: { op: "evaluateEdit", target: input, params: {
        operations: [{ op: "setCells", target: { sheetId: "model", range: "A1" }, params: { value: 30 } }], read: { op: "readRange" }
      } }
    } })).resolves.toMatchObject({ value: { status: "evaluated", calculationPending: true, result: { cells: [{ value: 20 }] } } });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "automatic-mode", input: {
      operations: [{ op: "setWorkbookCalculationMode", target: "workbook", params: { mode: "automatic" } }]
    } })).resolves.toMatchObject({ value: { status: "staged", changedCells: 0, calculationMode: "automatic", existingFormulaResults: "recalculated" } });
    const draft = await sdk.invoke({ requestId, toolName: "document_read", operationId: "automatic-output", input });
    expect(draft.value).toMatchObject({ status: "staged", cells: [{ value: 30 }] });
    expect(draft.value).not.toHaveProperty("calculationPending");
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 20 });
    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => previews.length).toBe(1);
    expect(previews[0]).toMatchObject({ sourceText: expect.stringContaining("calculation is manual"),
      candidateText: expect.stringContaining("calculation is automatic") });
    expect(sdk.decidePreview(previews[0]!.id, "approved")).toBe(true);
    await pending;
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 30 });
    await workbook.undo("undo-automatic");
    expect(workbook.calculationPending()).toBe(true);
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 20 });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads and approves changing only the save-time calculation policy of a manual workbook", async () => {
  const address = { sheetId: "model", row: 0, column: 0 };
  const workbook = await openWorkbook({ ...seed, formulaPendingRevision: 0,
    calculationSettings: { mode: "manual", recalculateBeforeSave: true, iterativeCalculation: false, maxIterations: 100, maxChange: 0.001 },
    formulaResults: [{ ...address, result: { status: "value", value: 2 } }]
  }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const reviews: QuireDocumentPreview[] = [];
  sdk.subscribe(event => { if (event.type === "preview") reviews.push(event.preview); });
  try {
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "policy-before", input: {} }))
      .resolves.toMatchObject({ value: { calculationSettings: { recalculateBeforeSave: true }, calculationPending: true } });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "disable-saving-calculation", input: {
      operations: [{ op: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual", recalculateBeforeSave: false } }]
    } })).resolves.toMatchObject({ value: { status: "staged", recalculateBeforeSave: false, changedCells: 0 } });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "policy-staged", input: {} }))
      .resolves.toMatchObject({ value: { calculationSettings: { recalculateBeforeSave: false }, calculationPending: true } });
    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => reviews.length).toBe(1);
    expect(reviews[0]).toMatchObject({ target: { kind: "workbook" },
      sourceText: expect.stringContaining("Recalculation before saving is enabled"),
      candidateText: expect.stringContaining("Recalculation before saving is disabled") });
    expect(workbook.calculationSettings().recalculateBeforeSave).toBe(true);
    expect(sdk.decidePreview(reviews[0]!.id, "approved")).toBe(true);
    await pending;
    expect(workbook.calculationSettings().recalculateBeforeSave).toBe(false);
    expect(workbook.calculationPending()).toBe(true);
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: 2 });
    await workbook.undo("restore-saving-calculation");
    expect(workbook.calculationSettings().recalculateBeforeSave).toBe(true);
  } finally { sdk.destroy(); await workbook.close(); }
});

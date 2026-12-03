import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { expect, it } from "vitest";
import type { QuireDocumentPreview } from "../document-sdk/types";
import { createQuireAiWorkbookSdk } from "./sdk";

const snapshot: WorkbookSnapshot = { version: 1, revision: 0, id: "ai-array", name: "数组操作",
  sheets: [{ id: "data", name: "数据", cells: [] }] };

it("reads derived cells in the private draft and approves the same randomized array results", async () => {
  const workbook = await openWorkbook(snapshot, { calculation: openUniverWorkbookCalculation });
  const range = parseWorkbookRange("data", "B2:C3");
  const address = { sheetId: "data", row: 2, column: 2 };
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const previews: QuireDocumentPreview[] = [];
  sdk.subscribe(event => { if (event.type === "preview") previews.push(event.preview); });
  try {
    expect(sdk.tools(requestId).find(tool => tool.name === "document_edit")?.description).toContain("Use params.formula when the workbook should calculate an expression.");
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "dynamic-formula", input: { operations: [
      { op: "setCells", target: { sheetId: "data", range: "B2" }, params: { formula: "=RANDARRAY(2,2)" } }
    ] } })).resolves.toMatchObject({ value: { status: "staged", changedCells: 1, formulaSpillChanges: {
      count: 1, sample: [{ before: null, after: range }]
    } } });
    const staged = await sdk.invoke({ requestId, toolName: "document_read", operationId: "array-cell", input: { sheetId: "data", range: "C3" } });
    expect(staged.value).toMatchObject({ status: "staged", cells: [{ address: "C3", value: expect.any(Number),
      spill: { range: "B2:C3", formulaCell: "B2", derived: true } }] });
    const { cells: [{ value }] } = staged.value as { cells: [{ value: number }] };
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: null });
    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => previews.length).toBe(1);
    expect(previews[0]?.candidateText).toContain('Calculate dynamic array results in "数据"!B2:C3.');
    expect(sdk.decidePreview(previews[0]!.id, "approved")).toBe(true);
    await pending;
    expect(workbook.readCell(address)).toMatchObject({ input: null, result: { status: "value", value }, spill: range });
    await workbook.undo("undo-ai-array");
    expect(workbook.readCell(address).result).toEqual({ status: "value", value: null });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("uses a dynamic defined name and spill formula in one reviewed workbook request", async () => {
  const workbook = await openWorkbook({ ...snapshot, sheets: [{ ...snapshot.sheets[0]!, cells: [
    { row: 1, column: 1, input: { kind: "formula", formula: "=SEQUENCE(3,1,10)" } }
  ] }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const destination = { sheetId: "data", row: 1, column: 4 };
  const reviews: QuireDocumentPreview[] = [];
  sdk.subscribe(event => { if (event.type === "preview") reviews.push(event.preview); });
  try {
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "name-live-range", input: { operations: [
      { op: "defineWorkbookName", target: { sheetId: "data", range: "B2" }, params: { id: "live", name: "结果范围", spill: true } }
    ] } })).resolves.toMatchObject({ value: { status: "staged" } });
    await sdk.invoke({ requestId, toolName: "document_edit", operationId: "store-formula-like-text", input: { operations: [
      { op: "setCells", target: { sheetId: "data", range: "E2" }, params: { value: "=SUM(B2#)" } }
    ] } });
    const literal = await sdk.invoke({ requestId, toolName: "document_read", operationId: "check-literal",
      input: { sheetId: "data", range: "E2" } });
    expect(literal.value).toMatchObject({ status: "staged", cells: [{ address: "E2", value: "=SUM(B2#)", literalFormulaText: true }] });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "summarize-live-range", input: { operations: [
      { op: "setCells", target: { sheetId: "data", range: "E2" }, params: { formula: "=SUM(结果范围)+ROWS(B2#)" } }
    ] } })).resolves.toMatchObject({ value: { status: "staged" } });
    const staged = await sdk.invoke({ requestId, toolName: "document_read", operationId: "check-live-total",
      input: { sheetId: "data", range: "E2" } });
    expect(staged.value).toMatchObject({ status: "staged", cells: [{ address: "E2", value: 36 }] });
    expect(workbook.definedNames()).toHaveLength(0);
    expect(workbook.readCell(destination).input).toBeNull();
    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => reviews.length).toBe(1);
    expect(reviews[0]?.candidateText).toContain("='数据'!$B$2#");
    expect(sdk.decidePreview(reviews[0]!.id, "approved")).toBe(true);
    await pending;
    expect(workbook.readCell(destination).result).toEqual({ status: "value", value: 36 });
    expect(workbook.definedNames()[0]?.target).toMatchObject({ kind: "range", spill: true });
    await workbook.undo("undo-live-total");
    expect(workbook.definedNames()).toHaveLength(0);
    expect(workbook.readCell(destination).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

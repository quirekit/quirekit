import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { expect, it } from "vitest";
import type { QuireDocumentPreview } from "../../document-sdk/types";
import { createQuireAiWorkbookSdk } from "../sdk";
import type { QuireAiWorkbookSdk } from "../types";

const seed: WorkbookSnapshot = { id: "formula-task", name: "Formula review", version: 1, revision: 0, sheets: [
  { id: "orders", name: "订单", cells: [8, 9, 12345].map((value, row) => ({ row, column: 0, input: { kind: "value", value } })) },
  { id: "report", name: "汇总", cells: [{ row: 0, column: 1, input: { kind: "value", value: 4 } }] }
] };

/** @param sdk - Current workbook assistant. @returns The isolated candidate presented to the user. */
function nextReview(sdk: QuireAiWorkbookSdk): Promise<QuireDocumentPreview> {
  return new Promise(resolve => {
    const unsubscribe = sdk.subscribe(event => {
      if (event.type !== "preview") return;
      unsubscribe();
      resolve(event.preview);
    });
  });
}

it("reviews real cross-sheet formula results while keeping model reads on published inputs", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const source = parseWorkbookRange("orders", "A1:A2"), destination = parseWorkbookRange("report", "B1:B2");
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "full-access",
    task: { kind: "formula", source, destination, revision: 0 } });
  try {
    const requestId = sdk.captureRequest().id;
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "formula-catalog", input: {
      names: ["setCells", "fillFormula", "clearCells", "evaluateEdit"]
    } });
    expect(help.value).toMatchObject({ entries: [{ name: "setCells" }, { name: "fillFormula" }], unknown: ["clearCells", "evaluateEdit"] });
    /** @param operationId - Unique call. @param op - Proposed command. @param range - Write range. @param params - Formula input.
     * @returns Result of attempting to stage the checked operation. */
    function write(operationId: string, op: string, range: string, params: object) {
      return sdk.invoke({ requestId, toolName: "document_edit", operationId, input: { operations: [{ op, target: { sheetId: "report", range }, params }] } });
    }
    await expect(write("literal", "setCells", "B1", { value: "=1+1" })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(write("outside", "setCells", "C1", { formula: "=1+1" })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "outside-read", input: { range: "A3" } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    await expect(write("fill-formulas", "fillFormula", "B1:B2", { anchor: "B1", formula: "='订单'!$A1*2" }))
      .resolves.toMatchObject({ value: { status: "staged", changedCells: 2 } });
    const modelRead = await sdk.invoke({ requestId, toolName: "document_read", operationId: "published-target", input: { sheetId: "report", range: "B1:B2" } });
    expect(modelRead.value).toMatchObject({ cells: [{ address: "B1", value: 4 }, { address: "B2", value: null }] });
    const awaiting = nextReview(sdk);
    const finishing = sdk.finishRequest!(requestId, new AbortController().signal).catch((error: unknown) => error);
    const review = await awaiting;
    expect(review.changes).toMatchObject([
      { section: "汇总!B1", text: [{ kind: "removed", text: "4" }, { kind: "inserted", text: "='订单'!$A1*2" }],
        formats: [{ label: "计算结果", after: "16" }] },
      { section: "汇总!B2", excerpt: "=订单!$A2*2", formats: [{ label: "计算结果", after: "18" }] }
    ]);
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect(await finishing).toBeUndefined();
    expect(workbook.readCell({ sheetId: "report", row: 1, column: 1 })).toMatchObject({
      input: { kind: "formula", formula: "=订单!$A2*2" }, result: { status: "value", value: 18 }
    });
    await workbook.undo("undo-formulas");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("keeps dynamic arrays inside the accepted output and allows discarding the calculated proposal", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const source = parseWorkbookRange("orders", "A1:A2");
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "formula", source,
    destination: parseWorkbookRange("report", "C1:C2"), revision: 0 } });
  try {
    const requestId = sdk.captureRequest().id;
    /** @param operationId - Unique call. @param formula - Excel array expression. @returns Its proposal or scope rejection. */
    function setArray(operationId: string, formula: string) {
      return sdk.invoke({ requestId, toolName: "document_edit", operationId, input: { operations: [
        { op: "setCells", target: { sheetId: "report", range: "C1" }, params: { formula } }
      ] } });
    }
    await expect(setArray("spill-outside", "=SEQUENCE(3,1,10)")).rejects.toMatchObject({ code: "permission-denied" });
    const awaiting = nextReview(sdk);
    const pending = setArray("spill-inside", "=SEQUENCE(2,1,10)");
    const review = await awaiting;
    expect(review.changes).toMatchObject([{ section: "汇总!C1", excerpt: "=SEQUENCE(2,1,10)",
      formats: [{ label: "计算结果", after: expect.stringContaining("C1:C2") }] }]);
    expect(workbook.formulaSpills()).toEqual([]);
    expect(sdk.decidePreview(review.id, "rejected")).toBe(true);
    await expect(pending).resolves.toMatchObject({ value: { status: "rejected" } });
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("rechecks the write grant when a formula result is approved", async () => {
  let writable = true;
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation, authorizeWrite: () => writable });
  const destination = parseWorkbookRange("report", "C1");
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, task: { kind: "formula",
    source: parseWorkbookRange("orders", "A1:A2"), destination, revision: 0 } });
  try {
    const requestId = sdk.captureRequest().id;
    await sdk.invoke({ requestId, toolName: "document_edit", operationId: "formula-with-live-grant", input: { operations: [
      { op: "setCells", target: { sheetId: "report", range: "C1" }, params: { formula: "=SUM(订单!A1:A2)" } }
    ] } });
    const awaiting = nextReview(sdk);
    const publishing = sdk.finishRequest!(requestId, new AbortController().signal).catch((error: unknown) => error);
    const review = await awaiting;
    expect(review.changes).toMatchObject([{ section: "汇总!C1", formats: [{ label: "计算结果", after: "17" }] }]);
    writable = false;
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    expect(await publishing).toMatchObject({ code: "permission-denied" });
    expect(workbook.readCell({ sheetId: "report", row: 0, column: 2 }).input).toBeNull();
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

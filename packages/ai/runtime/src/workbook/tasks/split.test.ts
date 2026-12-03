import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import type { QuireDocumentPreview, QuireDocumentSdk } from "../../document-sdk/types";
import { createQuireAiWorkbookSdk } from "../sdk";

const sheetId = "orders";
const texts = ["实收：125.00；订单号：0007；备注：加急", "订单号=0088 | 备注=带小票"];
const seed: WorkbookSnapshot = { id: "text-split", name: "文本记录", version: 1, revision: 0, sheets: [
  { id: sheetId, name: "订单", cells: [
    ...texts.map((value, row) => ({ row, column: 0, input: { kind: "value" as const, value } })),
    { row: 0, column: 1, input: { kind: "value", value: "保留" } }
  ] },
  { id: "other", name: "其他工作表", cells: [] }
] };
const target = { sheetId, range: "A1:A2" };
const source = parseWorkbookRange(sheetId, target.range);
const options = { mode: { type: "labels", labels: ["订单号", "实收", "备注"] } };

/** @param sdk - Connected task SDK. @returns Its next approval request. */
function nextReview(sdk: QuireDocumentSdk): Promise<QuireDocumentPreview> {
  return new Promise(resolve => {
    const unsubscribe = sdk.subscribe(event => {
      if (event.type !== "preview") return;
      unsubscribe();
      resolve(event.preview);
    });
  });
}

it("previews and approves one native split inside the accepted blank output", async () => {
  let writable = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: ranges => writable && ranges.every(range => range.startColumn >= 2) });
  const initialSheets = workbook.snapshot().sheets;
  const sdk = createQuireAiWorkbookSdk(workbook, {
    task: { kind: "split", source, destination: parseWorkbookRange(sheetId, "C1:E2"), revision: 0 },
    stageEdits: true, authorizationMode: () => "full-access"
  });
  try {
    const requestId = sdk.captureRequest().id;
    const readTool = sdk.tools(requestId).find(tool => tool.name === "document_read")!;
    expect(JSON.stringify(readTool.modelParameters ?? readTool.parameters)).toContain('"labels"');
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "split-help", input: {
      names: ["splitTextToColumns", "previewDataCleanup", "setCells", "evaluateEdit"]
    } });
    expect(help.value).toMatchObject({ entries: [{ name: "splitTextToColumns" }, { name: "previewDataCleanup" }],
      unknown: ["setCells", "evaluateEdit"] });
    /** @param id - Call identity. @param params - Proposed native rule. @returns The reviewed split without publication. */
    function preview(id: string, params: object = options) {
      return sdk.invoke({ requestId, toolName: "document_read", operationId: id, input: { query: {
        op: "previewDataCleanup", target, params: { kind: "splitTextToColumns", options: params }
      } } });
    }
    const native = await preview("split-sample");
    expect(native.value).toMatchObject({
      output: { sheetId, range: "C1:E2" }, collisions: 0,
      sample: [{ row: 1, values: ["0007", 125, "加急"] }, { row: 2, values: ["0088", null, "带小票"] }]
    });
    expect((await preview("flat-split-preview", { mode: "labels", labels: options.mode.labels })).value)
      .toEqual({ ...(native.value as object), previewRef: expect.any(String) });
    await expect(preview("too-wide", { mode: { ...options.mode, labels: [...options.mode.labels, "客户"] } }))
      .rejects.toMatchObject({ code: "invalid-input", message: expect.stringContaining("needs 4 output columns") });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "out-of-scope", input: { range: "B1", sheetId } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "includes-gap", input: { range: "A1:E2", sheetId } }))
      .rejects.toMatchObject({ code: "permission-denied" });

    /** @param id - Call identity. @param params - Proposed native rule. @param request - Task request.
     * @returns Private stage computed from the published source. */
    function propose(id: string, params: object, request = requestId) {
      return sdk.invoke({ requestId: request, toolName: "document_edit", operationId: id,
        input: { operations: [{ op: "splitTextToColumns", target, params }] } });
    }
    await expect(propose("wrong-output", { ...options, destination: { cell: "D1" } })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(propose("wrong-sheet", { ...options, destination: { cell: "C1", sheetId: "other" } })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(propose("overwrite", { ...options, overwrite: true })).rejects.toMatchObject({ code: "permission-denied" });

    for (const decision of ["reject", "revoke", "commit"] as const) {
      const request = decision === "reject" ? requestId : sdk.captureRequest().id;
      await expect(propose("split-" + decision, options, request)).resolves.toMatchObject({ value: { status: "staged", changedCells: 5 } });
      await expect(propose("extra-" + decision, options, request)).rejects.toMatchObject({ code: "operation-conflict" });
      const awaiting = nextReview(sdk);
      const finished = sdk.finishRequest!(request, new AbortController().signal).catch((error: unknown) => error);
      const review = await awaiting;
      expect(review.candidateText).toMatch(/订单!C1\s+"0007"/u);
      expect(review.candidateText).toMatch(/订单!D1\s+125/u);
      expect(workbook.revision).toBe(0);
      writable = decision !== "revoke";
      expect(sdk.decidePreview(review.id, decision === "reject" ? "rejected" : "approved")).toBe(true);
      if (decision === "revoke") expect(await finished).toMatchObject({ code: "permission-denied" });
      else expect(await finished).toBeUndefined();
      writable = true;
    }
    expect(workbook.revision).toBe(1);
    expect(sdk.describeRequest?.(requestId)).toBeUndefined();
    expect(workbook.readCell({ sheetId, row: 0, column: 0 }).input).toEqual({ kind: "value", value: texts[0] });
    expect(workbook.readCell({ sheetId, row: 0, column: 2 }).input).toEqual({ kind: "value", value: "0007" });
    expect(workbook.readCell({ sheetId, row: 1, column: 3 }).input).toBeNull();
    await workbook.undo("undo-split");
    expect(workbook.snapshot().sheets).toEqual(initialSheets);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("refuses to split into an occupied cell even if the host accepted the rectangle", async () => {
  const workbook = await openWorkbook(seed);
  const sdk = createQuireAiWorkbookSdk(workbook, {
    task: { kind: "split", source, destination: parseWorkbookRange(sheetId, "B1:D2"), revision: 0 }
  });
  try {
    const requestId = sdk.captureRequest().id;
    const combined = await sdk.invoke({ requestId, toolName: "document_read", operationId: "adjacent-read", input: { range: "A1:D2", sheetId } });
    expect(combined.summary).toContain("保留");
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "occupied", input: {
      operations: [{ op: "splitTextToColumns", target, params: options }]
    } })).rejects.toMatchObject({ code: "permission-denied", message: expect.stringContaining("B1 already has content") });
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("stages a native free-text result from the latest preview of the same request", async () => {
  const text = "请在1904-01-05发货，0007已经付了125元。";
  const workbook = await openWorkbook({ ...seed, dateSystem: "1904", sheets: [
    { id: sheetId, name: "订单", cells: [{ row: 0, column: 0, input: { kind: "value", value: text } }] }
  ] });
  const sdk = createQuireAiWorkbookSdk(workbook, {
    task: { kind: "split", source: parseWorkbookRange(sheetId, "A1"), destination: parseWorkbookRange(sheetId, "B1:D1"), revision: 0 },
    stageEdits: true
  });
  const target = { sheetId, range: "A1" };
  const fields = ["订单号", "实收", "发货日期"];
  try {
    const requestId = sdk.captureRequest().id;
    /** @param id - Tool call identity. @param values - Literal proposals for the ordered fields. @returns Checked preview. */
    function preview(id: string, values: readonly (string | null)[]) {
      return sdk.invoke({ requestId, toolName: "document_read", operationId: id, input: { query: {
        op: "previewDataCleanup", target, params: { kind: "splitTextToColumns", options: {
          mode: { type: "extract", fields, records: [{ row: 1, values }] }, columns: [{ column: 2, type: "dateYmd" }]
        } }
      } } });
    }
    /** @param id - Tool call identity. @param request - Owning request. @param previewRef - Model's chosen preview.
     * @returns Checked draft step. */
    function stage(id: string, request: string, previewRef: string) {
      return sdk.invoke({ requestId: request, toolName: "document_edit", operationId: id, input: {
        operations: [{ op: "splitTextToColumns", target, params: { previewRef } }]
      } });
    }
    await expect(preview("invented-amount", ["0007", "999", "1904-01-05"]))
      .rejects.toMatchObject({ code: "invalid-input", message: expect.stringContaining("field 2 was not found") });
    const first = (await preview("only-id", ["0007", null, null])).value as { previewRef: string };
    const complete = await preview("exact-fragments", ["0007", "125", "1904-01-05"]);
    const { previewRef } = complete.value as { previewRef: string };
    expect(complete.value).toMatchObject({ output: { range: "B1:D1" }, fieldNames: fields, sample: [{ row: 1, values: ["0007", 125, 4] }] });
    await expect(stage("old-preview", requestId, first.previewRef)).rejects.toMatchObject({ code: "invalid-input" });
    await expect(stage("outside-request", sdk.captureRequest().id, previewRef)).rejects.toMatchObject({ code: "invalid-input" });

    await expect(stage("stage-preview", requestId, previewRef)).resolves.toMatchObject({ value: { status: "staged", changedCells: 3 } });
    const next = nextReview(sdk);
    const publish = sdk.finishRequest!(requestId, new AbortController().signal);
    const review = await next;
    expect(review.candidateText).toContain("B 订单号, C 实收, D 发货日期");
    expect(review.candidateText).toMatch(/订单!D1\s+1904-01-05/u);
    expect(workbook.readCell({ sheetId, row: 0, column: 1 }).input).toBeNull();
    expect(sdk.decidePreview(review.id, "approved")).toBe(true);
    await publish;
    expect(workbook.readCell({ sheetId, row: 0, column: 0 }).input).toEqual({ kind: "value", value: text });
    expect(workbook.readCell({ sheetId, row: 0, column: 1 }).input).toEqual({ kind: "value", value: "0007" });
    await workbook.undo("undo-extract");
    expect(workbook.readCell({ sheetId, row: 0, column: 1 }).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

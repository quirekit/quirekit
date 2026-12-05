import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import type { QuireDocumentPreview } from "../../document-sdk/types";
import { createQuireAiWorkbookSdk } from "../sdk";

const sheetId = "orders";
const note = "交付说明：核对来源后再处理付款。" + "原始编号和金额必须保留。".repeat(12);
const wrapped = note.replace("交付说明：", "交付说明：\n");
const seed: WorkbookSnapshot = { version: 1, id: "wrap", name: "订单", revision: 0, sheets: [{
  id: sheetId, name: "订单", cells: [{ row: 0, column: 0, input: { kind: "value", value: note } },
    { row: 0, column: 1, input: { kind: "value", value: "范围外文字" } }]
}] };
const source = parseWorkbookRange(sheetId, "A1");
const cell = { sheetId, row: 0, column: 0 };
const params = { breaks: [{ after: "交付说明：" }] };

it("offers the exact text and only the line break command, then requires approval even with full access", async () => {
  const workbook = await openWorkbook(seed);
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "wrap", source, revision: 0 },
    stageEdits: true, authorizationMode: () => "full-access" });
  try {
    const { id: requestId } = sdk.captureRequest();
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "help-wrap",
      input: { names: ["insertCellLineBreaks", "setCells", "evaluateEdit"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "insertCellLineBreaks" }], unknown: ["setCells", "evaluateEdit"] });
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "notes", input: { selection: {} } });
    expect(read.value).toMatchObject({ cells: [{ value: note }] });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "outside-read",
      input: { sheetId, range: "B1" } })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "outside-edit",
      input: { operations: [{ op: "insertCellLineBreaks", target: { sheetId, range: "B1" }, params }] } }))
      .rejects.toMatchObject({ code: "permission-denied" });
    const staged = await sdk.invoke({ requestId, toolName: "document_edit", operationId: "stage",
      input: { operations: [{ op: "insertCellLineBreaks", target: { sheetId, range: "A1" }, params }] } });
    expect(staged.value).toMatchObject({ status: "staged" });
    const pending = new Promise<QuireDocumentPreview>(resolve => {
      const stop = sdk.subscribe(event => {
        if (event.type !== "preview") return;
        stop();
        resolve(event.preview);
      });
    });
    const publishing = sdk.finishRequest!(requestId, new AbortController().signal);
    const review = await pending;
    expect(review.candidateText).toContain("交付说明：\\n");
    expect(review.changes).toMatchObject([{ section: "订单!A1", text: [
      { kind: "same", text: "交付说明：" }, { kind: "inserted", text: "↵" }, { kind: "same", text: note.slice("交付说明：".length) }
    ] }]);
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: note });
    sdk.decidePreview(review.id, "approved");
    await publishing;
    expect(workbook.readCell(cell).input).toEqual({ kind: "value", value: wrapped });
    expect(workbook.readFormat(cell).wrap).toBe(true);
    await workbook.undo("undo-wrap");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("skips workbook-hidden text within the selected rectangle", async () => {
  const workbook = await openWorkbook(seed);
  const hidden = workbook.prepare({ operationId: "hide-b", baseRevision: 0, commands: [{
    name: "setWorksheetDimension", target: parseWorkbookRange(sheetId, "B1"), params: { axis: "column", hidden: true }
  }] });
  await workbook.commit(hidden.id);
  const sdk = createQuireAiWorkbookSdk(workbook, { task: { kind: "wrap", source: parseWorkbookRange(sheetId, "A1:B1"), revision: 1 } });
  try {
    const { id: requestId } = sdk.captureRequest();
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "visible-notes", input: { selection: {} } });
    expect(read.value).toMatchObject({ cells: [{ address: "A1", value: note }, { address: "B1", status: "hidden" }] });
    expect(JSON.stringify(read.value)).not.toContain("范围外文字");
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "hidden-edit",
      input: { operations: [{ op: "insertCellLineBreaks", target: { sheetId, range: "B1" }, params: { breaks: [{ after: "范围外" }] } }] } }))
      .rejects.toThrow(/visible text cell/u);
  } finally { sdk.destroy(); await workbook.close(); }
});

import { expect, it, vi } from "vitest";
import { openWorkbook } from "@quirekit/workbook";
import { reviewWorkbookText } from "./review";
import type { QuireAiModelCompletionRequest } from "../../manager/transform/types";
import { createQuireAiWorkbookSdk } from "../sdk";

it("anchors suggestions to the exact cell text and retains numeric tokens", async () => {
  const entries = [
    { id: "1", text: "🧾 账单以确认，等侯付款 0012。", address: "private coordinate" },
    { id: "2", text: "recieve and recieve again" }
  ];
  const corrections = [
    { id: "1", corrections: [
      { before: "等侯", after: "等候" },
      { before: "以确认", after: "已确认", reason: "同音字" },
      { before: "0012", after: "0013" },
      { before: "账单已经确认", after: "账单已确认" },
      { before: "以确", after: "已确" }
    ] },
    { id: "2", corrections: [
      { before: "recieve", after: "receive" },
      { before: "recieve again", after: "receive again" }
    ] }
  ];
  const complete = vi.fn(async (_request: QuireAiModelCompletionRequest) => ({ text: JSON.stringify(corrections) }));
  const signal = new AbortController().signal;
  expect(await reviewWorkbookText({ complete }, entries, signal)).toEqual([
    { id: "1", start: 5, before: "以确认", alternatives: ["已确认"], reason: "同音字" },
    { id: "1", start: 9, before: "等侯", alternatives: ["等候"] },
    { id: "2", start: 12, before: "recieve again", alternatives: ["receive again"] }
  ]);
  expect(complete).toHaveBeenCalledWith(expect.objectContaining({ signal }));
  expect(JSON.parse(complete.mock.calls[0]![0].prompt)).toEqual(entries.map(({ id, text }) => ({ id, text })));
});

it("rejects an unknown source and drops any result after cancellation", async () => {
  const entries = [{ id: "0", text: "recieve" }];
  const abort = new AbortController();
  await expect(reviewWorkbookText({ complete: async () => ({ text: '[{"id":"outside","corrections":[]}]' }) }, entries, abort.signal))
    .rejects.toThrow("可核对的校对结果");
  await expect(reviewWorkbookText({ complete: async () => {
    abort.abort();
    return { text: "[]" };
  } }, entries, abort.signal)).rejects.toHaveProperty("name", "AbortError");
});

it("exposes the exact correction through the same registered command and approval path", async () => {
  const workbook = await openWorkbook({ version: 1, id: "proofing", name: "Proofing", revision: 0,
    sheets: [{ id: "sample", name: "Sample", cells: [{ row: 0, column: 0, input: { kind: "value", value: "recieve" } }] }] });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const target = { sheetId: "sample", range: "A1" };
  const address = { sheetId: "sample", row: 0, column: 0 };
  const review = vi.fn();
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    review(workbook.readCell(address).input);
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "proofing-help", input: { names: ["replaceCellText"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "replaceCellText", effect: "write", description: expect.stringContaining("UTF-16") }] });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "proofing-change", input: { operations: [
      { op: "replaceCellText", target, params: { replacements: [{ start: 0, before: "recieve", after: "receive" }] } }
    ] } })).resolves.toMatchObject({ value: { status: "staged", changedCells: 1 } });
    expect(workbook.readCell(address).input).toEqual({ kind: "value", value: "recieve" });
    await sdk.finishRequest!(requestId, new AbortController().signal);
    expect(review).toHaveBeenCalledOnce();
    expect(review).toHaveBeenCalledWith({ kind: "value", value: "recieve" });
    expect(workbook.readCell(address).input).toEqual({ kind: "value", value: "receive" });
  } finally { stop(); sdk.releaseRequest(requestId); sdk.destroy(); await workbook.close(); }
});

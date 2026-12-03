import { openWorkbook, parseWorkbookRange, planWorkbookAiFormulas, workbookAiFormulaCommands, type WorkbookAiFunctionKind } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { evaluateWorkbookAiFormulas } from "./function-calculation";
import { createQuireAiWorkbookSdk } from "./sdk";

const cases: readonly { readonly fn: WorkbookAiFunctionKind; readonly parameter: string; readonly result: string; readonly argument: object }[] = [
  { fn: "translate", parameter: "英语", result: "Paid", argument: { parameter: "英语" } },
  { fn: "ask", parameter: "缩写为两个字", result: "已付", argument: { parameter: "缩写为两个字" } },
  { fn: "extract", parameter: "提取回款状态", result: "已支付", argument: { parameter: "提取回款状态" } },
  { fn: "classify", parameter: "已支付，未支付", result: "已支付", argument: { labels: ["已支付", "未支付"] } },
  { fn: "sentiment", parameter: "积极，中性，消极", result: "中性", argument: { labels: ["积极", "中性", "消极"] } },
  { fn: "summarize", parameter: "5", result: "已支付", argument: { limit: 5 } }
];

it("evaluates six kinds with typed scoped values, publishes the batch and limits raw result writes to the host", async () => {
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Book", sheets: [{ id: "orders", name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "已支付" } },
    { row: 0, column: 10, input: { kind: "value", value: "Outside scope" } }
  ] }] });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "full-access" });
  try {
    const entries = cases.map(({ fn, parameter }, index) => planWorkbookAiFormulas(workbook, { mode: "create", fn, parameter,
      source: parseWorkbookRange("orders", "A1"), destination: parseWorkbookRange("orders", "B" + (index + 1)) }).entries[0]!);
    let consumed = 0;
    const results = await evaluateWorkbookAiFormulas({
      /** @param request - Exact structured provider request. @returns Deterministic responses for the checked operands. */
      async complete(request) {
        const input = JSON.parse(request.prompt) as { id: number }[];
        expect(request.prompt).not.toContain("Outside scope");
        const answer = input.map((item, index) => {
          const expected = cases[consumed + index]!;
          expect(item).toEqual({ id: index, function: expected.fn, cells: [["已支付"]], ...expected.argument });
          return { id: item.id, value: expected.result };
        }).reverse();
        consumed += input.length;
        return { text: JSON.stringify(answer) };
      }
    }, entries, new AbortController().signal);
    expect(results).toEqual(cases.map(item => item.result));
    expect(workbook.revision).toBe(0);
    const commands = workbookAiFormulaCommands({ revision: 0, entries }, results);
    const candidate = workbook.prepare({ operationId: "results", baseRevision: 0, commands });
    await workbook.commit(candidate.id);
    const { id: requestId } = sdk.captureRequest();
    await expect(sdk.invoke({ requestId, operationId: "direct-raw-result", toolName: "document_edit", input: { operations: [
      { op: commands[0]!.name, target: { sheetId: "orders", range: "B1" }, params: commands[0]!.params }
    ] } })).rejects.toMatchObject({ code: "command-unavailable" });
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "stored-result", input: { sheetId: "orders", range: "B1" } });
    expect(read.value).toMatchObject({ cells: [{ resultSource: "external-cache", value: "Paid" }] });
    await workbook.undo("undo-results");
    expect(workbook.readCell({ sheetId: "orders", row: 0, column: 1 }).input).toBeNull();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("rejects unknown labels and incomplete model batches", async () => {
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Book", sheets: [{ id: "orders", name: "Orders", cells: [] }] });
  try {
    const plan = planWorkbookAiFormulas(workbook, { mode: "create", fn: "classify", parameter: "一类,二类",
      source: parseWorkbookRange("orders", "A1:A2"), destination: parseWorkbookRange("orders", "B1:B2") });
    const signal = new AbortController().signal;
    await expect(evaluateWorkbookAiFormulas({ complete: async () => ({ text: '[{"id":0,"value":"一类"}]' }) }, plan.entries, signal))
      .rejects.toThrow("每个结果格");
    await expect(evaluateWorkbookAiFormulas({ complete: async () => ({ text: '[{"id":0,"value":"错误"},{"id":1,"value":"二类"}]' }) }, plan.entries, signal))
      .rejects.toThrow("标签");
    expect(workbook.revision).toBe(0);
  } finally { await workbook.close(); }
});

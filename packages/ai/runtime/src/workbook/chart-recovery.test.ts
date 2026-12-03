import { expect, it } from "vitest";
import { openWorkbook, type WorkbookSnapshot } from "@quirekit/workbook";
import { createQuireAiWorkbookSdk } from "./sdk";

const names = ["订单", "回款流水", "汇总"];
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "chart-recovery", name: "订单与回款",
  sheets: ["orders", "receipts", "summary"].map((id, index) => ({ id, name: names[index]!, cells: [
    ["项目", "金额"], ["甲", 120], ["乙", 50]
  ].flatMap((record, row) => record.map((value, column) => ({ row, column, input: { kind: "value", value } }))) })) };

it("repairs a rejected first chart step and publishes three linked charts in one approved edit", async () => {
  const workbook = await openWorkbook(seed);
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const edit = { requestId, toolName: "document_edit" };
  const reviews: string[] = [];
  const stop = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    expect(workbook.revision).toBe(0);
    expect(workbook.charts()).toEqual([]);
    expect(event.preview.candidateText).toContain('Insert column chart "订单金额"');
    expect(event.preview.candidateText).toContain('Insert column chart "回款流水金额"');
    expect(event.preview.candidateText).toContain('Insert pie chart "汇总金额"');
    reviews.push(event.preview.id);
    sdk.decidePreview(event.preview.id, "approved");
  });
  try {
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "chart-help", input: { names: ["createChart"] } });
    const operations = seed.sheets.map(({ id: sheetId, name }, index) => ({ op: "createChart", target: { sheetId, range: "E2:K15" },
      params: { type: index === 2 ? "pie" : "column", title: name + "金额", binding: {
        categories: { sheetId, range: "A2:A3" }, series: [{ name: "模型中的名称", nameCell: { sheetId, range: "B1" }, values: { sheetId, range: "B2:B3" } }]
      } } }));
    const invalid = structuredClone(operations);
    invalid[1]!.params.binding.series[0]!.nameCell.range = "B1:B2";
    await expect(sdk.invoke({ ...edit, operationId: "invalid-series-heading", input: { operations: invalid } }))
      .rejects.toMatchObject({ code: "invalid-input", message: expect.stringMatching(/name.*one cell/u) });
    expect(workbook.charts()).toEqual([]);
    const repaired = await sdk.invoke({ ...edit, operationId: "three-charts", input: { operations } });
    expect(repaired.value).toMatchObject({ status: "staged", step: 1, changedCells: 0, chartChangeCount: 3 });
    expect(repaired.summary).toContain("3 chart changes");
    expect(JSON.stringify(help.value)).toContain("title cell takes precedence");
    await sdk.finishRequest!(requestId, new AbortController().signal);
    expect(reviews).toHaveLength(1);
    expect(workbook.revision).toBe(1);
    expect(workbook.charts().map(({ anchor, binding }) => ({ sheetId: anchor.sheetId, series: binding.series[0] }))).toEqual(
      seed.sheets.map(({ id: sheetId }) => ({ sheetId, series: { nameCell: { sheetId, row: 0, column: 1 },
        values: { sheetId, startRow: 1, endRow: 2, startColumn: 1, endColumn: 1 } } })));
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
    await workbook.undo("undo-three-charts");
    expect(workbook.charts()).toEqual([]);
  } finally { stop(); sdk.releaseRequest(requestId); sdk.destroy(); await workbook.close(); }
});

it("discards earlier staged results if a later native chart command fails", async () => {
  const workbook = await openWorkbook(seed);
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "full-access" });
  const { id: requestId } = sdk.captureRequest();
  const edit = { requestId, toolName: "document_edit" };
  const chart = { op: "createChart", target: { sheetId: "orders", range: "A1:B3" }, params: { type: "column" } };
  try {
    await sdk.invoke({ ...edit, operationId: "first-chart", input: { operations: [chart] } });
    await expect(sdk.invoke({ ...edit, operationId: "invalid-second-chart", input: { operations: [{ ...chart, params: { type: "column",
      position: { from: { cell: "H4" }, to: { cell: "A1" } } } }] } })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(sdk.invoke({ ...edit, operationId: "try-publishing-partial-charts", input: { operations: [chart] } }))
      .rejects.toMatchObject({ code: "draft-discarded" });
    await expect(sdk.finishRequest!(requestId, new AbortController().signal)).rejects.toMatchObject({ code: "draft-discarded" });
    expect(workbook.revision).toBe(0);
    expect(workbook.charts()).toEqual([]);
  } finally { sdk.releaseRequest(requestId); sdk.destroy(); await workbook.close(); }
});

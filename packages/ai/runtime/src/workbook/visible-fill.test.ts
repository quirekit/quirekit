import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { createQuireAiWorkbookSdk } from "./sdk";

const sheetId = "orders";
const target = { sheetId, range: "C2:C4" };
const seed: WorkbookSnapshot = {
  id: "visible-orders", name: "应收", version: 1, revision: 0,
  sheets: [{ id: sheetId, name: "订单", cells: [
    { row: 1, column: 0, input: { kind: "value", value: 100 } },
    { row: 1, column: 2, input: { kind: "formula", formula: "=$A2*2" } },
    { row: 2, column: 2, input: { kind: "value", value: "历史核对" } },
    { row: 3, column: 0, input: { kind: "value", value: 120 } }
  ], dimensions: { rows: [{ first: 2, last: 2, hidden: true }], columns: [] } }]
};

it("reviews and publishes only visible destinations through the registered workbook fill command", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: ranges => ranges.every(range => range.startRow === 3 && range.endRow === 3) });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const reviews: string[] = [];
  const detach = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    reviews.push(event.preview.candidateText);
    expect(workbook.revision).toBe(0);
    sdk.decidePreview(event.preview.id, "approved");
  });
  const operations = [{ op: "fillCells", target, params: { direction: "down", sourceLength: 1, mode: "copy", visibleOnly: true } }];
  const range = parseWorkbookRange(sheetId, target.range);
  try {
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "fill-help", input: { names: ["fillCells"] } });
    expect(JSON.stringify(help.value)).toContain("visibleOnly");
    const trial = await sdk.invoke({ requestId, toolName: "document_read", operationId: "try-fill", input: { query: {
      op: "evaluateEdit", target: { sheetId, range: "C4" }, params: { operations, read: { op: "readRange" } }
    } } });
    expect(trial.value).toMatchObject({ status: "evaluated", baseRevision: 0 });
    expect(JSON.stringify(trial.value)).toContain("240");
    expect(workbook.readRange(range).cells[2]!.input).toBeNull();
    const edit = await sdk.invoke({ requestId, toolName: "document_edit", operationId: "fill", input: { operations } });
    expect(edit.value).toMatchObject({ status: "committed", receipt: { revision: 1 } });
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toContain("C4");
    expect(reviews[0]).not.toContain("历史核对");
    const cells = workbook.readRange(range).cells;
    expect(cells[1]!.input).toEqual({ kind: "value", value: "历史核对" });
    expect(cells[2]).toMatchObject({ input: { kind: "formula", formula: "=$A4*2" }, result: { status: "value", value: 240 } });
    await workbook.undo("undo-visible");
    expect(workbook.readRange(range).cells[2]!.input).toBeNull();
  } finally { detach(); sdk.destroy(); await workbook.close(); }
});

it("previews and publishes a series in explicit record order without reviewing or writing skipped rows", async () => {
  const sheet = seed.sheets[0]!;
  const workbook = await openWorkbook({ ...seed, sheets: [{ ...sheet, cells: [
    ...sheet.cells, { row: 4, column: 2, input: { kind: "value", value: 5 } }
  ] }] }, { calculation: openUniverWorkbookCalculation, authorizeWrite: ranges => ranges.every(range =>
    range.startColumn === 2 && range.endColumn === 2 && range.startRow === range.endRow && [1, 3].includes(range.startRow)) });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const reviews: string[] = [];
  const detach = sdk.subscribe(event => {
    if (event.type !== "preview") return;
    reviews.push(event.preview.candidateText);
    expect(workbook.revision).toBe(0);
    sdk.decidePreview(event.preview.id, "approved");
  });
  const scope = { sheetId, range: "C2:C5" };
  const operations = [{ op: "fillCells", target: scope, params: {
    direction: "down", sourceLength: 1, mode: "series", visibleOnly: true, rowOffsets: [3, 0, 2], overwrite: true
  } }];
  /** @returns Original cell inputs in file order, including the protected middle record. */
  const inputs = () => workbook.readRange(parseWorkbookRange(sheetId, scope.range)).cells.map(cell => cell.input);
  try {
    const before = inputs();
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "help-order", input: { names: ["fillCells"] } });
    expect(JSON.stringify(help.value)).toContain("rowOffsets");
    const trial = await sdk.invoke({ requestId, toolName: "document_read", operationId: "try-order", input: { query: {
      op: "evaluateEdit", target: { sheetId, range: "C4" }, params: { operations, read: { op: "readRange" } }
    } } });
    expect(trial.value).toMatchObject({ status: "evaluated", baseRevision: 0 });
    expect(inputs()).toEqual(before);
    const edit = await sdk.invoke({ requestId, toolName: "document_edit", operationId: "commit-order", input: { operations } });
    expect(edit.value).toMatchObject({ status: "committed", receipt: { revision: 1 } });
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toContain("C2");
    expect(reviews[0]).toContain("C4");
    expect(reviews[0]).not.toContain("历史核对");
    expect(inputs()).toEqual([{ kind: "value", value: 6 }, before[1], { kind: "value", value: 7 }, before[3]]);
    await workbook.undo("undo-ordered");
    expect(inputs()).toEqual(before);
  } finally { detach(); sdk.destroy(); await workbook.close(); }
});

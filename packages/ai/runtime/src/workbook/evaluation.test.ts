import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { createQuireAiWorkbookSdk } from "./sdk";

const orders = { sheetId: "orders", range: "B2" };
const summary = { sheetId: "summary", range: "A1" };
const sum = { sheetId: summary.sheetId, row: 0, column: 0 };
const seed: WorkbookSnapshot = { version: 1, id: "candidate", name: "回款", revision: 0, sheets: [
  { id: orders.sheetId, name: "订单", cells: [
    { row: 1, column: 0, input: { kind: "value", value: 250 } },
    { row: 1, column: 1, input: { kind: "value", value: 200 } },
    { row: 1, column: 2, input: { kind: "formula", formula: "=A2-B2" } },
    { row: 2, column: 0, input: { kind: "value", value: 120 } },
    { row: 2, column: 2, input: { kind: "formula", formula: "=A3-B3" } }
  ] },
  { id: summary.sheetId, name: "汇总", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=SUM('订单'!C2:C3)" } }
  ] }
] };

/** @param payment - Hypothetical replacement value. @returns A native candidate edit, also used for a real commit. */
function changePayment(payment: number) {
  return [{ op: "setCells", target: orders, params: { cells: [[{ kind: "value", value: payment }]] } }];
}

/** @param payment - Replacement value. @returns A paged read of the dependent result in the prepared edit. */
function trial(payment: number) {
  return { query: { op: "evaluateEdit", target: summary, params: {
    operations: changePayment(payment), read: { op: "readRange" }
  } } };
}

it("exposes the workbook's registered formula relationships through the read tool for a viewer", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation, isEditable: () => false });
  const sdk = createQuireAiWorkbookSdk(workbook);
  const { id: requestId } = sdk.captureRequest();
  try {
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "trace-help", input: { names: ["traceFormula"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "traceFormula", effect: "read", target: "range" }] });
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "trace-references",
      input: { query: { op: "traceFormula", target: summary, params: { direction: "precedents" } } } });
    expect(read.value).toMatchObject({ revision: 0, direction: "precedents", coverage: "registered-same-workbook",
      source: { ...summary, sheet: "汇总" }, count: 1, ranges: [{ sheetId: "orders", sheet: "订单", range: "C2:C3" }], nextOffset: null });
    const reverse = await sdk.invoke({ requestId, toolName: "document_read", operationId: "trace-dependents",
      input: { query: { op: "traceFormula", target: { sheetId: "orders", range: "C2:C3" }, params: { direction: "dependents" } } } });
    expect(reverse.value).toMatchObject({ direction: "dependents", ranges: [{ ...summary, sheet: "汇总" }] });
    expect(workbook.revision).toBe(0);
    expect(workbook.history().undo).toBe(false);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("withholds formula relationships if the disclosure policy changes while the query waits", async () => {
  let allowed = true;
  let onStarted!: () => void;
  let resume!: () => void;
  const started = new Promise<void>(resolve => { onStarted = resolve; });
  const resumed = new Promise<void>(resolve => { resume = resolve; });
  const workbook = await openWorkbook(seed, { calculation: async (snapshot, appearance) => {
    const engine = await openUniverWorkbookCalculation(snapshot, appearance);
    return { ...engine, async traceFormula(target, direction) {
      onStarted();
      await resumed;
      return engine.traceFormula!(target, direction);
    } };
  } });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizeRead: () => allowed });
  try {
    const response = sdk.invoke({ toolName: "document_read", operationId: "trace-revoked",
      input: { query: { op: "traceFormula", target: summary, params: { direction: "precedents" } } } });
    await started;
    allowed = false;
    const rejection = expect(response).rejects.toMatchObject({ code: "permission-denied" });
    resume();
    await rejection;
    expect(workbook.revision).toBe(0);
  } finally { resume(); sdk.destroy(); await workbook.close(); }
});

it("calculates alternative candidate edits in one request, then approves and undoes the chosen edit", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const events: string[] = [];
  const detach = workbook.subscribe(({ kind }) => { events.push(kind); });
  try {
    const help = await sdk.invoke({ requestId, toolName: "document_help", operationId: "trial-help", input: { names: ["evaluateEdit"] } });
    expect(help.value).toMatchObject({ entries: [{ name: "evaluateEdit", effect: "read" }] });
    const first = await sdk.invoke({ requestId, toolName: "document_read", operationId: "trial-250", input: trial(250) });
    expect(first.value).toMatchObject({
      status: "evaluated", baseRevision: 0, changedCells: 1,
      result: { source: { sheet: "汇总", range: "A1" }, cells: [{ address: "A1", value: 120 }] }
    });
    expect(sdk.getOperation("trial-250")).toMatchObject({ committed: false, receipts: [] });
    const second = await sdk.invoke({ requestId, toolName: "document_read", operationId: "trial-220", input: { query: {
      op: "evaluateEdit", target: { sheetId: orders.sheetId, range: "C2:C3" }, params: {
        operations: changePayment(220), read: { op: "aggregate", params: { column: "C", op: "sum" } }
      }
    } } });
    expect(second.value).toMatchObject({ status: "evaluated", result: { value: 150, matchedRows: 2 } });
    expect(workbook.revision).toBe(0);
    expect(workbook.readCell(sum).result).toEqual({ status: "value", value: 170 });
    expect(workbook.history().undo).toBe(false);
    expect(events).toEqual([]);
    const review = new Promise<void>((resolve, reject) => {
      const off = sdk.subscribe(event => {
        if (event.type !== "preview") return;
        off();
        try {
          expect(workbook.revision).toBe(0);
          expect(sdk.decidePreview(event.preview.id, "approved")).toBe(true);
          resolve();
        } catch (error) { reject(error); }
      });
    });
    const edit = sdk.invoke({ requestId, toolName: "document_edit", operationId: "accept-220",
      input: { operations: changePayment(220) } });
    await Promise.all([review, expect(edit).resolves.toMatchObject({ value: { status: "committed", receipt: { revision: 1 } } })]);
    expect(workbook.readCell(sum).result).toEqual({ status: "value", value: 150 });
    expect(events).toEqual(["commit"]);
    await workbook.undo("restore-payment");
    expect(workbook.readCell(sum).result).toEqual({ status: "value", value: 170 });
  } finally { detach(); sdk.destroy(); await workbook.close(); }
});

it("rejects hypothetical writes when an editor loses access", async () => {
  let allowed = true;
  let factories = 0;
  const workbook = await openWorkbook(seed, { calculation: async (snapshot, appearance) => {
    if (++factories === 2) allowed = false;
    return openUniverWorkbookCalculation(snapshot, appearance);
  } });
  const sdk = createQuireAiWorkbookSdk(workbook, { authorizeRead: () => allowed });
  try {
    await expect(sdk.invoke({ toolName: "document_read", operationId: "revoked", input: trial(250) }))
      .rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
    expect(workbook.readCell(sum).result).toEqual({ status: "value", value: 170 });
    allowed = true;
    await expect(sdk.invoke({ toolName: "document_read", operationId: "retry", input: trial(250) }))
      .resolves.toMatchObject({ value: { status: "evaluated", result: { cells: [{ value: 120 }] } } });
  } finally { sdk.destroy(); await workbook.close(); }
});

it("reads and sorts by recalculated values in one staged request, then publishes once", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const target = { sheetId: orders.sheetId, range: "A2:C3" };
  const sdk = createQuireAiWorkbookSdk(workbook, {
    stageEdits: true, authorizationMode: () => "request-approval", selection: () => parseWorkbookRange(target.sheetId, target.range)
  });
  const { id: requestId } = sdk.captureRequest();
  const query = { op: "readRange", target };
  const events: string[] = [];
  const reviews: string[] = [];
  workbook.subscribe(event => events.push(event.kind));
  const detach = sdk.subscribe(event => {
    if (event.type === "preview") reviews.push(event.preview.id);
  });
  try {
    const before = await sdk.invoke({ requestId, toolName: "document_read", operationId: "original-range", input: { query } });
    const ref = (before.value as { ref: string }).ref;
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "stage-payment", input: { operations: changePayment(100) } }))
      .resolves.toMatchObject({ value: { status: "staged", step: 1, baseRevision: 0, changedCells: 1 } });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "read-calculated-total", input: {
      ...summary
    } })).resolves.toMatchObject({ value: { status: "staged", step: 1, target: summary, cells: [{ value: 270 }] } });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "stage-sort", input: {
      operations: [{ op: "sortRows", target: { ref }, params: { header: false, keys: [{ column: "C", direction: "asc" }] } }]
    } })).resolves.toMatchObject({ value: { status: "staged", step: 2 } });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "outdated-range", input: { query: { op: "readRange", target: { ref } } } }))
      .rejects.toMatchObject({ code: "stale-target" });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "implicit-stale-range", input: { range: "C2:C3" } }))
      .rejects.toMatchObject({ code: "invalid-input", message: expect.stringContaining("sheetId") });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "read-sorted", input: {
      sheetId: orders.sheetId, range: "C2:C3"
    } })).resolves.toMatchObject({ value: { status: "staged", step: 2, cells: [{ value: 120 }, { value: 150 }] } });
    expect(workbook.readCell(sum).result).toEqual({ status: "value", value: 170 });
    expect(workbook.history().undo).toBe(false);
    expect(events).toEqual([]);
    expect(reviews).toEqual([]);
    expect(sdk.getOperation("stage-payment")).toMatchObject({ committed: false, receipts: [] });

    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => reviews.length).toBe(1);
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(reviews[0]!, "approved")).toBe(true);
    await pending;
    expect(workbook.revision).toBe(1);
    expect(workbook.readCell(sum).result).toEqual({ status: "value", value: 270 });
    expect(workbook.readCell({ sheetId: orders.sheetId, row: 1, column: 0 }).result).toEqual({ status: "value", value: 120 });
    expect(events).toEqual(["commit"]);
    expect(sdk.getOperation("stage-payment")).toMatchObject({ committed: true, receipts: [{ documentRevision: "1" }] });
    await workbook.undo("undo-steps");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
    expect(workbook.history().undo).toBe(false);
  } finally { detach(); sdk.releaseRequest(requestId); sdk.destroy(); await workbook.close(); }
});

it("includes a staged validation warning in one review and releases a rejected request", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const reviews: Array<{ id: string; candidateDocument: unknown }> = [];
  sdk.subscribe(event => { if (event.type === "preview") reviews.push(event.preview); });
  try {
    await sdk.invoke({ requestId, toolName: "document_edit", operationId: "stage-advice", input: { operations: [
      { op: "setDataValidation", target: orders, params: { type: "whole", operator: "between", first: 1, second: 250,
        alert: { level: "warning", message: "核对回款金额。" } } },
      ...changePayment(350)
    ] } });
    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => reviews.length).toBe(1);
    expect(reviews[0]?.candidateDocument).toMatchObject({ validationWarningCount: 1, validationWarnings: [{ target: "订单!B2" }] });
    expect(sdk.decidePreview(reviews[0]!.id, "rejected")).toBe(true);
    await pending;
    expect(workbook.revision).toBe(0);
    expect(workbook.history().undo).toBe(false);
    expect(sdk.getOperation("stage-advice")?.committed).toBe(false);
    sdk.releaseRequest(requestId);
    const direct = workbook.beginStagedEdit!({ operationId: "check-release", baseRevision: 0 });
    direct.discard();
  } finally { sdk.destroy(); await workbook.close(); }
});

it("corrects malformed command arguments within a staged request and reviews the complete edit once", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval" });
  const { id: requestId } = sdk.captureRequest();
  const reviews: string[] = [];
  const detach = sdk.subscribe(event => { if (event.type === "preview") reviews.push(event.preview.id); });
  const edit = { requestId, toolName: "document_edit" };
  try {
    expect(sdk.tools(requestId).find(tool => tool.name === "document_edit")?.description).toContain(
      'For a one-cell target, use op setCells with params {"value":10} or {"formula":"=SUM(A1:A3)"}'
    );
    const invalid = [{ op: "setCells", target: orders, params: { value: [250] } }];
    await expect(sdk.invoke({ ...edit, operationId: "malformed-first", input: { operations: invalid } }))
      .rejects.toMatchObject({ code: "invalid-input", message: expect.stringMatching(/setCells.*value.*Example params/u) });
    await expect(sdk.invoke({ ...edit, operationId: "corrected-first", input: { operations: [
      { op: "setCells", target: orders, params: { value: 250 } }
    ] } }))
      .resolves.toMatchObject({ value: { status: "staged", step: 1 } });
    const target = { sheetId: summary.sheetId, range: "B1" };
    await expect(sdk.invoke({ ...edit, operationId: "malformed-second", input: { operations: [
      { op: "setCells", target, params: { formula: "A1*2" } }
    ] } })).rejects.toMatchObject({ code: "invalid-input" });
    await expect(sdk.invoke({ requestId, toolName: "document_read", operationId: "inspect-retry", input: summary }))
      .resolves.toMatchObject({ value: { status: "staged", step: 1, cells: [{ value: 120 }] } });
    await expect(sdk.invoke({ ...edit, operationId: "corrected-second", input: { operations: [
      { op: "setCells", target, params: { formula: "=A1*2" } }
    ] } })).resolves.toMatchObject({ value: { status: "staged", step: 2 } });
    expect(workbook.readCell(sum).result).toEqual({ status: "value", value: 170 });

    const pending = sdk.finishRequest!(requestId, new AbortController().signal);
    await expect.poll(() => reviews.length).toBe(1);
    expect(workbook.revision).toBe(0);
    expect(sdk.decidePreview(reviews[0]!, "approved")).toBe(true);
    await pending;
    expect(workbook.readCell({ ...sum, column: 1 }).result).toEqual({ status: "value", value: 240 });
    await workbook.undo("undo-corrected-edit");
    expect(workbook.snapshot().sheets).toEqual(seed.sheets);
  } finally { detach(); sdk.releaseRequest(requestId); sdk.destroy(); await workbook.close(); }
});

it("cannot finalize an earlier staged edit after a later command was rejected and left unresolved", async () => {
  const workbook = await openWorkbook(seed);
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "full-access" });
  const { id: requestId } = sdk.captureRequest();
  try {
    await sdk.invoke({ requestId, toolName: "document_edit", operationId: "staged-payment", input: { operations: changePayment(100) } });
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "invalid-stage", input: {
      operations: [{ op: "unknownCommand", target: orders, params: {} }]
    } })).rejects.toMatchObject({ code: "command-unavailable" });
    await expect(sdk.finishRequest!(requestId, new AbortController().signal)).rejects.toMatchObject({ code: "draft-discarded" });
    expect(workbook.snapshot()).toEqual(seed);
    expect(workbook.history().undo).toBe(false);
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "read-discarded-stage", input: orders });
    expect(read.value).toMatchObject({ cells: [{ address: "B2", value: 200 }] });
  } finally { sdk.releaseRequest(requestId); sdk.destroy(); await workbook.close(); }
});

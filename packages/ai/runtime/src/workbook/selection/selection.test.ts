import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { createQuireAiWorkbookSdk } from "../sdk";

const sheetId = "orders";
const seed: WorkbookSnapshot = {
  id: "personal-view", name: "应收", version: 1, revision: 0,
  sheets: [{ id: sheetId, name: "订单", cells: [20, "未选记录", null, "个人隐藏", 5].flatMap((value, i) =>
    value === null ? [] : [{ row: i + 1, column: 2, input: { kind: "value" as const, value } }]) }]
};
const displayRange = parseWorkbookRange(sheetId, "C2:C5");
const params = { direction: "down", sourceLength: 1, mode: "series", overwrite: true };

/** @returns A display selection whose first sample is the last physical record. */
async function setup() {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: ranges => ranges.every(range => range.startColumn === 2 && range.endColumn === 2
      && range.startRow === range.endRow && [1, 3].includes(range.startRow)) });
  const rows = [5, 1, 3];
  const isCurrent = vi.fn(() => true);
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval",
    selection: () => ({ displayRange, rows, isCurrent }) });
  const { id: requestId } = sdk.captureRequest();
  let count = 0;
  /** @param input - Query data. @returns SDK result. */
  const read = (input: object) => sdk.invoke({ requestId, toolName: "document_read", operationId: "read-" + ++count, input });
  /** @param target - Opaque view or explicit file range. @param options - Proposed fill arguments. @returns Draft step. */
  const edit = (target: object, options: object = params) => sdk.invoke({ requestId, toolName: "document_edit",
    operationId: "edit-" + ++count, input: { operations: [{ op: "fillCells", target, params: options }] } });
  /** @returns Live workbook values in physical order. */
  const values = () => workbook.readRange(parseWorkbookRange(sheetId, "C2:C6")).cells.map(cell =>
    cell.input?.kind === "value" ? cell.input.value : null);
  /** Releases the document session and its private draft. */
  async function close() { sdk.destroy(); await workbook.close(); }
  return { workbook, sdk, requestId, rows, isCurrent, read, edit, values, close };
}

it("pages a private selection in display order, evaluates and approves only its physical destinations", async () => {
  const { workbook, sdk, requestId, rows, read, edit, values, close } = await setup();
  try {
    rows.reverse();
    expect(sdk.describeRequest?.(requestId)).toContain("display order");
    const before = values();
    const first = await read({ selection: { limit: 2, includeFormat: true } });
    const { ref } = first.value as { ref: string };
    const target = { ref };
    expect(ref).toBeTruthy();
    const description = sdk.describeRequest?.(requestId);
    expect(description).toContain(JSON.stringify(target));
    expect(description).toContain("approval card");
    expect(JSON.stringify(first.value)).not.toContain("C2:C5");
    expect(first.value).toMatchObject({ target, totalCells: 3, cells: [
      { address: "C6", value: 5, format: expect.anything() }, { address: "C2", value: 20 }
    ], nextOffset: 2 });
    expect((await read({ query: { op: "readRange", target, params: { offset: 2 } } })).value)
      .toMatchObject({ target, cells: [{ address: "C4" }], nextOffset: null });
    const operations = [{ op: "fillCells", target, params }];
    const trial = await read({ query: { op: "evaluateEdit", target, params: { operations, read: { op: "readRange" } } } });
    const cells = [{ address: "C6", value: 5 }, { address: "C2", value: 6 }, { address: "C4", value: 7 }];
    expect(trial.value).toMatchObject({ status: "evaluated", changedCells: 2, result: { cells } });
    expect((await edit(target)).value).toMatchObject({ status: "staged", changedCells: 2 });
    expect((await read({ selection: {} })).value).toMatchObject({ status: "staged", cells });
    expect(values()).toEqual(before);
    const reviews: string[] = [];
    sdk.subscribe(event => {
      if (event.type !== "preview") return;
      reviews.push(event.preview.candidateText);
      sdk.decidePreview(event.preview.id, "approved");
    });
    await sdk.finishRequest!(requestId, new AbortController().signal);
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toContain("C2");
    expect(reviews[0]).toContain("C4");
    expect(reviews[0]).not.toMatch(/未选记录|个人隐藏/);
    expect(values()).toEqual([6, "未选记录", 7, "个人隐藏", 5]);
    await workbook.undo("undo-order");
    expect(values()).toEqual(before);
  } finally { await close(); }
});

it("evaluates and approves an exact replacement without expanding a view reference to intervening records", async () => {
  const { workbook, sdk, requestId, read, values, close } = await setup();
  try {
    const { target } = (await read({ selection: {} })).value as { target: { ref: string } };
    const operations = [{ op: "replaceMatchingCells", target, params: { query: "20", replacement: "30", wholeCell: true } }];
    const trial = await read({ query: { op: "evaluateEdit", target, params: { operations, read: { op: "readRange" } } } });
    expect(trial.value).toMatchObject({ status: "evaluated", changedCells: 1,
      result: { cells: [{ address: "C6", value: 5 }, { address: "C2", value: 30 }, { address: "C4" }] } });
    expect((await sdk.invoke({ requestId, toolName: "document_edit", operationId: "replace", input: { operations } })).value)
      .toMatchObject({ status: "staged", changedCells: 1 });
    expect(values()[0]).toBe(20);
    sdk.subscribe(event => { if (event.type === "preview") sdk.decidePreview(event.preview.id, "approved"); });
    await sdk.finishRequest!(requestId, new AbortController().signal);
    expect(values()).toEqual([30, "未选记录", null, "个人隐藏", 5]);
    await workbook.undo("undo-replace");
    expect(values()[0]).toBe(20);
  } finally { await close(); }
});

it("blocks replacement address overrides, worksheet rectangles over the view and replay after a view change", async () => {
  const { workbook, sdk, requestId, isCurrent, read, close } = await setup();
  try {
    const { target } = (await read({ selection: {} })).value as { target: { ref: string } };
    const args = { query: "20", replacement: "21" };
    let sequence = 0;
    /** @param ref - Requested target. @param command - Requested edits. @returns Native tool response. */
    const replace = (ref: object, command: object) => sdk.invoke({ requestId, toolName: "document_edit",
      operationId: "replace-" + ++sequence, input: { operations: [{ op: "replaceMatchingCells", target: ref, params: command }] } });
    await expect(replace({ sheetId, range: "C2:C6" }, args)).rejects.toMatchObject({ code: "invalid-input" });
    await expect(replace(target, { ...args, onlyCells: ["C3"] })).rejects.toMatchObject({ code: "invalid-input" });
    await replace(target, args);
    sdk.subscribe(event => {
      if (event.type === "preview") { isCurrent.mockReturnValue(false); sdk.decidePreview(event.preview.id, "approved"); }
    });
    await expect(sdk.finishRequest!(requestId, new AbortController().signal)).rejects.toMatchObject({ code: "stale-view" });
    expect(workbook.revision).toBe(0);
  } finally { await close(); }
});

it("refuses a physical fill over the selection, overrides, other requests and a view change during approval", async () => {
  const { workbook, sdk, requestId, isCurrent, read, edit, values, close } = await setup();
  try {
    const before = values();
    const { target } = (await read({ selection: {} })).value as { target: { ref: string } };
    expect(target.ref).toBeTruthy();
    const other = sdk.captureRequest();
    expect(sdk.describeRequest?.(other.id)).not.toContain(target.ref);
    await expect(sdk.invoke({ requestId: other.id, operationId: "borrow", toolName: "document_read",
      input: { query: { op: "readRange", target } } })).rejects.toMatchObject({ code: "stale-target" });
    await expect(edit({ sheetId, range: "C2:C5" })).rejects.toMatchObject({ code: "invalid-input" });
    for (const override of [{ rowOffsets: [0, 1] }, { rowOffsets: [0, 4, 2] }, { rowOffsets: [4, 0, 2, 1] }, { skipRowOffsets: [1] }, { visibleOnly: false }]) {
      await expect(edit(target, { ...params, ...override })).rejects.toMatchObject({ code: "invalid-input" });
    }
    await edit(target);
    const outcomes: string[] = [];
    sdk.subscribe(event => {
      if (event.type === "preview-settled") outcomes.push(event.decision);
      if (event.type !== "preview") return;
      isCurrent.mockReturnValue(false);
      sdk.decidePreview(event.preview.id, "approved");
    });
    await expect(sdk.finishRequest!(requestId, new AbortController().signal)).rejects.toMatchObject({ code: "stale-view" });
    expect(outcomes).toEqual(["cancelled"]);
    await expect(read({ selection: {} })).rejects.toMatchObject({ code: "stale-view" });
    expect(values()).toEqual(before);
    expect(workbook.history().undo).toBe(false);
  } finally { await close(); }
});

it.each(["right", "left"])("counts visible sample columns when filling %s across a hidden field", async direction => {
  const amounts = direction === "right" ? [2, 99, 4, 0] : [0, 99, 4, 2];
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: sheetId, name: "订单",
    dimensions: { rows: [], columns: [{ first: 1, last: 1, hidden: true }] },
    cells: amounts.map((value, column) => ({ row: 3, column, input: { kind: "value" as const, value } }))
  }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { selection: () => ({
    displayRange: parseWorkbookRange(sheetId, "A2:D2"), rows: [3], isCurrent: () => true
  }) });
  const { id: requestId } = sdk.captureRequest();
  try {
    const read = await sdk.invoke({ requestId, operationId: "read-visible-fields", toolName: "document_read", input: { selection: {} } });
    expect(read.value).toMatchObject({ visibleColumns: 3, cells: [{ address: "A4" }, { address: "C4" }, { address: "D4" }] });
    const { target } = read.value as { target: { ref: string } };
    const result = await sdk.invoke({ requestId, operationId: "fill-visible-fields", toolName: "document_edit",
      input: { operations: [{ op: "fillCells", target, params: { ...params, direction, sourceLength: 2 } }] } });
    expect(result.value).toMatchObject({ status: "committed" });
    const actual = workbook.readRange(parseWorkbookRange(sheetId, "A4:D4")).cells.map(cell =>
      cell.input?.kind === "value" ? cell.input.value : null);
    expect(actual).toEqual(direction === "right" ? [2, 99, 4, 6] : [6, 99, 4, 2]);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("does not capture a view without read access or widen an unmappable view to its screen rectangle", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const selection = vi.fn(() => ({ displayRange, rows: [], isCurrent: () => true }));
  const authorizeRead = vi.fn(() => false);
  const sdk = createQuireAiWorkbookSdk(workbook, { selection, authorizeRead });
  try {
    const denied = sdk.captureRequest();
    expect(selection).not.toHaveBeenCalled();
    expect(sdk.describeRequest?.(denied.id)).toBeUndefined();
    authorizeRead.mockReturnValue(true);
    const { id: requestId } = sdk.captureRequest();
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "mixed", input: { selection: {} } });
    expect(read.value).toMatchObject({ selection: null });
    expect(read.value).not.toHaveProperty("target");
    await expect(sdk.invoke({ requestId, toolName: "document_edit", operationId: "unsafe",
      input: { operations: [{ op: "fillCells", target: { sheetId, range: "C2:C5" }, params }] } }))
      .rejects.toMatchObject({ code: "invalid-input" });
    expect(workbook.revision).toBe(0);
  } finally { sdk.destroy(); await workbook.close(); }
});

it("accepts the exact redundant order supplied by a model for a filtered and sorted selection", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: sheetId, name: "订单",
    cells: [35, 70, 90, 8].map((value, index) => ({ row: index + 1, column: 2, input: { kind: "value" as const, value } }))
  }] }, { calculation: openUniverWorkbookCalculation });
  const sdk = createQuireAiWorkbookSdk(workbook, { selection: () => ({ displayRange, rows: [4, 1, 3], isCurrent: () => true }) });
  const { id: requestId } = sdk.captureRequest();
  try {
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "selected", input: { selection: {} } });
    const { target } = read.value as { target: { ref: string } };
    const edit = await sdk.invoke({ requestId, toolName: "document_edit", operationId: "fill-selected", input: {
      operations: [{ op: "fillCells", target, params: { ...params, visibleOnly: true, rowOffsets: [3, 0, 2] } }]
    } });
    expect(edit.value).toMatchObject({ status: "committed" });
    expect(workbook.readRange(displayRange).cells.map(cell => cell.input?.kind === "value" && cell.input.value)).toEqual([9, 70, 10, 8]);
  } finally { sdk.destroy(); await workbook.close(); }
});

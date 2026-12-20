import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "@quirekit/workbook-univer";
import { createQuireAiWorkbookSdk } from "../sdk";

const sheetId = "ledger";
const displayRange = parseWorkbookRange(sheetId, "B2:D4");
const original: WorkbookSnapshot = { id: "review", name: "Ledger", revision: 0, version: 1, sheets: [{
  id: sheetId, name: "Orders", cells: [1, 2, 3].flatMap(row => [1, 2, 3].map(column =>
    ({ row, column, input: { kind: "value" as const, value: row === 2 || column === 2 ? "保留" : row * 10 + column } })))
}] };
const cells = [[51, 53], [71, 73]].map(row => row.map(value => ({ kind: "value", value })));

/** @returns A reverse display order with one filtered record and one hidden field. */
async function open() {
  let restricted = false;
  const workbook = await openWorkbook(original, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: ranges => !restricted || ranges.every(r => r.startRow === r.endRow && r.startColumn === r.endColumn
      && [1, 3].includes(r.startRow) && [1, 3].includes(r.startColumn)) });
  await workbook.commit(workbook.prepare({ operationId: "hide", baseRevision: 0, commands: [
    { name: "setWorksheetDimension", target: parseWorkbookRange(sheetId, "C1"), params: { axis: "column", hidden: true } }
  ] }).id);
  restricted = true;
  const isCurrent = vi.fn(() => true);
  const sdk = createQuireAiWorkbookSdk(workbook, { stageEdits: true, authorizationMode: () => "request-approval",
    selection: () => ({ displayRange, rows: [3, 1], isCurrent }) });
  const { id: requestId } = sdk.captureRequest();
  let seq = 0;
  /** @param toolName - SDK lane. @param input - Model arguments. @returns Result for this capture. */
  const run = (toolName: "document_edit" | "document_read", input: object) => sdk.invoke({ requestId, toolName, input, operationId: "grid-" + ++seq });
  const { target } = (await run("document_read", { selection: {} })).value as { target: { ref: string } };
  /** @returns All nine cells in original order. */
  const values = () => workbook.readRange(displayRange).cells.map(cell => cell.input?.kind === "value" ? cell.input.value : null);
  /** Releases the draft and source. */
  async function close() { sdk.destroy(); await workbook.close(); }
  return { workbook, sdk, requestId, isCurrent, run, target, values, close };
}

it.each(["setCells", "pasteCells"])("maps a %s matrix in view order through evaluation, approval, undo and redo", async op => {
  const { workbook, sdk, requestId, run, target, values, close } = await open();
  try {
    const operations = [{ op, target, params: { cells } }];
    const before = values();
    const trial = await run("document_read", { query: { op: "evaluateEdit", target, params: { operations, read: { op: "readRange" } } } });
    expect(trial.value).toMatchObject({ status: "evaluated", changedCells: 4,
      result: { cells: [{ address: "B4", value: 51 }, { address: "D4", value: 53 }, { address: "B2", value: 71 }, { address: "D2", value: 73 }] } });
    expect((await run("document_edit", { operations })).value).toMatchObject({ status: "staged", changedCells: 4 });
    expect(values()).toEqual(before);
    const approved: string[] = [];
    sdk.subscribe(event => {
      if (event.type !== "preview") return;
      approved.push(event.preview.candidateText);
      sdk.decidePreview(event.preview.id, "approved");
    });
    await sdk.finishRequest!(requestId, new AbortController().signal);
    expect(approved).toHaveLength(1);
    expect(approved[0]).not.toContain("保留");
    const after = [71, "保留", 73, "保留", "保留", "保留", 51, "保留", 53];
    expect(values()).toEqual(after);
    await workbook.undo("undo");
    expect(values()).toEqual(before);
    await workbook.redo("redo");
    expect(values()).toEqual(after);
  } finally { await close(); }
});

it.each(["clearCells", "setCellFormat"])("reviews %s on visible cells without exposing or authorizing the hidden gaps", async op => {
  const { workbook, sdk, requestId, run, target, values, close } = await open();
  try {
    const params = op === "clearCells" ? {} : { bold: true };
    const operations = [{ op, target, params }];
    const before = values();
    await expect(run("document_edit", { operations: [{ op, target: { sheetId, range: "B2:D4" }, params }] }))
      .rejects.toMatchObject({ code: "invalid-input" });
    const trial = await run("document_read", { query: { op: "evaluateEdit", target, params: { operations, read: { op: "readRange" } } } });
    expect(trial.value).toMatchObject({ status: "evaluated", changedCells: 4,
      result: { cells: [{ address: "B4" }, { address: "D4" }, { address: "B2" }, { address: "D2" }] } });
    expect((await run("document_edit", { operations })).value).toMatchObject({ status: "staged", changedCells: 4 });
    /** @returns The actual nine cell styles, including the unselected rows and columns. */
    const bold = () => [1, 2, 3].flatMap(row => [1, 2, 3].map(column => workbook.readFormat({ sheetId, row, column }).bold ?? false));
    expect(values()).toEqual(before);
    expect(bold()).not.toContain(true);
    const previews: string[] = [];
    sdk.subscribe(event => {
      if (event.type !== "preview") return;
      previews.push(event.preview.candidateText);
      sdk.decidePreview(event.preview.id, "approved");
    });
    await sdk.finishRequest!(requestId, new AbortController().signal);
    expect(previews).toHaveLength(1);
    expect(previews[0]).not.toContain("保留");
    const changed = op === "clearCells" ? before.map(value => value === "保留" ? value : null) : before;
    const styles = before.map(value => op === "setCellFormat" && value !== "保留");
    expect(values()).toEqual(changed);
    expect(bold()).toEqual(styles);
    await workbook.undo("undo");
    expect(values()).toEqual(before);
    expect(bold()).not.toContain(true);
    await workbook.redo("redo");
    expect(values()).toEqual(changed);
    expect(bold()).toEqual(styles);
  } finally { await close(); }
});

it("rejects address overrides, incomplete matrices, physical bounds and a changed view before approval", async () => {
  const { workbook, sdk, requestId, run, target, isCurrent, close } = await open();
  try {
    const rectangle = { sheetId, range: "B2:D4" };
    /** @param params - Proposed matrix. @param ref - Target. @param op - Command. @returns SDK response. */
    const edit = (params: object, ref: object = target, op = "pasteCells") =>
      run("document_edit", { operations: [{ op, target: ref, params }] });
    for (const invalid of [{ cells: cells.flat() }, { cells: [cells[0]] }, { cells: cells.map(row => [row[0]]) }, { cells, rowOffsets: [0, 1] },
      { cells, columnOffsets: [1, 2] }, { cells, expandTable: true }, { cells, source: { startColumn: 0, rows: [0, 1] } }]) {
      await expect(edit(invalid)).rejects.toMatchObject({ code: "invalid-input" });
    }
    for (const name of ["pasteCells", "setCells"]) {
      await expect(edit({ cells }, rectangle, name)).rejects.toMatchObject({ code: "invalid-input" });
    }
    await edit({ cells });
    sdk.subscribe(event => {
      if (event.type === "preview") { isCurrent.mockReturnValue(false); sdk.decidePreview(event.preview.id, "approved"); }
    });
    await expect(sdk.finishRequest!(requestId, new AbortController().signal)).rejects.toMatchObject({ code: "stale-view" });
    expect(workbook.revision).toBe(1);
  } finally { await close(); }
});

it.each(["row", "column"])("validates an unambiguous flat %s vector before binding it to visible positions", async axis => {
  const workbook = await openWorkbook(original);
  const column = axis === "column";
  const sdk = createQuireAiWorkbookSdk(workbook, {
    selection: () => ({ displayRange: parseWorkbookRange(sheetId, column ? "B2:B4" : "B2:C2"),
      rows: column ? [3, 1] : [1], isCurrent: () => true }), authorizationMode: () => "full-access"
  });
  const { id: requestId } = sdk.captureRequest();
  try {
    const read = await sdk.invoke({ requestId, toolName: "document_read", operationId: "read", input: { selection: {} } });
    const { target } = read.value as { target: { ref: string } };
    /** @param vector - Proposed typed entries. @param operationId - Invocation key. @returns Actual SDK edit. */
    const edit = (vector: unknown[], operationId: string) => sdk.invoke({ requestId, toolName: "document_edit", operationId,
      input: { operations: [{ op: "setCells", target, params: { cells: vector } }] } });
    await expect(edit([1, 2], "invalid-types")).rejects.toMatchObject({ code: "invalid-input" });
    await expect(edit([cells[0]![0]], "incomplete")).rejects.toMatchObject({ code: "invalid-input" });
    expect(workbook.revision).toBe(0);
    await edit(cells[0]!, "ordered");
    expect(workbook.readCell({ sheetId, row: 1, column: 1 }).input).toMatchObject({ value: column ? 53 : 51 });
    expect(workbook.readCell({ sheetId, row: column ? 3 : 1, column: column ? 1 : 2 }).input).toMatchObject({ value: column ? 51 : 53 });
    expect(workbook.readCell({ sheetId, row: 2, column: 1 }).input).toMatchObject({ value: "保留" });
  } finally { sdk.destroy(); await workbook.close(); }
});

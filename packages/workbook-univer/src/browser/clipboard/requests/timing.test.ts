// @vitest-environment happy-dom

import { afterEach, expect, it, vi } from "vitest";
import { createWorkbookRowProjection, openWorkbook, parseWorkbookRange, type WorkbookRowProjection } from "@quirekit/workbook";
import { bindGridClipboard } from "../../clipboard";
import type { WorkbookGridOptions, WorkbookGridSelection } from "../../types";
import { workbookGridClipboardMime } from "../native-copy";
import type { GridClipboardContent } from "../types";
import * as system from "../system";

afterEach(() => { vi.restoreAllMocks(); });

/** @param sheet - Active sheet id. @param row - One-based target row. @returns A grid selection. */
function selected(sheet = "orders", row = 2): WorkbookGridSelection {
  return { range: parseWorkbookRange(sheet, "B" + row), cell: { sheetId: sheet, row: row - 1, column: 1 } };
}

/** @returns A grid whose system clipboard read completes under test control. */
async function createGrid() {
  const access = { editable: true };
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "book", name: "Ledger", sheets: [
    { id: "orders", name: "Orders", cells: [{ row: 1, column: 1, input: { kind: "value", value: "new cut" } }] },
    { id: "review", name: "Review", cells: [] }
  ] }, { isEditable: () => access.editable });
  const parent = document.createElement("div");
  const view = { selection: selected(), projection: undefined as WorkbookRowProjection | undefined, editing: false, rows: [] as number[] };
  const onEdit = vi.fn(), onError = vi.fn(), onPendingCut = vi.fn();
  const requestPaste = vi.fn<NonNullable<WorkbookGridOptions["requestPaste"]>>();
  const binding = bindGridClipboard({ workbook, parent, requestPaste, onEdit, onError, onPendingCut, onHistory: vi.fn(), onSelection: vi.fn(),
    filterView: { read: () => null, rows: () => view.rows, rowProjection: id => id === "orders" ? view.projection : undefined }
  }, () => view.selection, () => view.editing);
  let resolve!: (data: GridClipboardContent) => void, reject!: (error: Error) => void;
  const read = new Promise<GridClipboardContent>((accept, fail) => { resolve = accept; reject = fail; });
  vi.spyOn(system, "readGridSystemClipboard").mockReturnValueOnce(read);

  return { view, access, workbook, parent, requestPaste, onEdit, onError, onPendingCut, binding, resolve, reject,
    /** Releases grid listeners and the workbook at the end of each case. */
    async close() { binding.dispose(); await workbook.close(); } };
}

it.each(["switch sheet", "select another cell", "add a selection", "start typing", "sort privately", "change filter"])(
  "refuses the destination when a user can %s while the clipboard prompt is pending", async change => {
    const grid = await createGrid();
    const { view, binding } = grid;
    try {
      const paste = binding.execute("paste-values", view.selection.range, 0);
      if (change === "switch sheet") view.selection = selected("review");
      if (change === "select another cell") view.selection = selected("orders", 3);
      if (change === "add a selection") view.selection = { ...selected(), ranges: [selected().range, selected("orders", 4).range] };
      if (change === "start typing") view.editing = true;
      if (change === "sort privately") view.projection = createWorkbookRowProjection("orders", [
        { ...parseWorkbookRange("orders", "A2:C3"), destinations: [2, 1] }
      ]);
      if (change === "change filter") view.rows = [5];
      grid.resolve({ text: "old", data: "" });
      await paste;
      expect(grid.onEdit).not.toHaveBeenCalled();
      expect(grid.onError).toHaveBeenCalledOnce();
      expect(grid.onError.mock.calls[0]![0].message).toMatch(/重新选择目标/);
    } finally { await grid.close(); }
  });

it.each(["accept", "cancel", "escape", "dispose", "change selection", "revoke"])(
  "guards a user paste gesture after browser access was denied (%s)", async action => {
    const grid = await createGrid();
    try {
      const range = grid.view.selection.range;
      const paste = grid.binding.execute("paste-values", range, 0);
      grid.reject(new DOMException("Gesture required", "NotAllowedError"));
      await vi.waitFor(() => expect(grid.requestPaste).toHaveBeenCalledOnce());
      const [mode, target, receive, signal] = grid.requestPaste.mock.calls[0]!;
      expect([mode, target]).toEqual(["paste-values", range]);
      expect(grid.onEdit).not.toHaveBeenCalled();
      if (action === "escape") grid.binding.cancelCut();
      if (action === "dispose") grid.binding.dispose();
      if (action === "change selection") grid.view.selection = selected("review");
      if (action === "revoke") grid.access.editable = false;
      const transfer = new DataTransfer();
      transfer.setData("text/plain", "=1+2");
      receive(action === "cancel" ? null : transfer);
      receive(transfer);
      await paste;
      expect(signal.aborted).toBe(true);
      if (action === "accept") {
        expect(grid.onEdit).toHaveBeenCalledOnce();
        expect(grid.onEdit.mock.calls[0]?.[0]).toMatchObject([{ target: range, params: { cells: [[{ kind: "value", value: "=1+2" }]] } }]);
      } else expect(grid.onEdit).not.toHaveBeenCalled();
      expect(grid.onError).toHaveBeenCalledTimes(action === "change selection" ? 1 : 0);
    } finally { await grid.close(); }
  });

it("does not paste when the host revokes editing without changing the workbook revision", async () => {
  const grid = await createGrid();
  try {
    const paste = grid.binding.execute("paste", grid.view.selection.range, 0);
    grid.access.editable = false;
    grid.resolve({ text: "blocked", data: "" });
    await paste;
    expect(system.readGridSystemClipboard).toHaveBeenCalledOnce();
    expect(grid.onEdit).not.toHaveBeenCalled();
    expect(grid.workbook.revision).toBe(0);
  } finally { await grid.close(); }
});

it("does not reuse a rectangle after the active cell moves inside it", async () => {
  const grid = await createGrid();
  try {
    const range = parseWorkbookRange("orders", "B2:B3");
    grid.view.selection = { ...selected(), range };
    const paste = grid.binding.execute("paste", range, 0);
    grid.view.selection = { ...selected("orders", 3), range };
    grid.resolve({ text: "stale", data: "" });
    await paste;
    expect(grid.onEdit).not.toHaveBeenCalled();
    expect(grid.onError.mock.calls[0]![0].message).toMatch(/选区已变化/);
  } finally { await grid.close(); }
});

it.each(["escape", "dispose", "new paste", "new cut", "error after dispose"])(
  "ignores a superseded system clipboard result after %s", async action => {
    const grid = await createGrid();
    const { binding, view } = grid;
    try {
      const paste = binding.execute("paste", view.selection.range, 0);
      if (action === "escape") binding.cancelCut();
      if (action === "dispose" || action === "error after dispose") binding.dispose();
      if (action === "new paste") {
        vi.mocked(system.readGridSystemClipboard).mockResolvedValueOnce({ text: "new", data: "" });
        await binding.execute("paste", view.selection.range, 0);
      }
      const clipboardData = new DataTransfer();
      if (action === "new cut") {
        grid.parent.dispatchEvent(new ClipboardEvent("cut", { clipboardData, cancelable: true }));
        expect(grid.onPendingCut).toHaveBeenCalledWith(view.selection.range);
      }
      if (action === "error after dispose") grid.reject(new Error("expired permission request"));
      else grid.resolve({ text: "stale", data: "" });
      await paste;
      expect(grid.onError).not.toHaveBeenCalled();
      expect(grid.onEdit).toHaveBeenCalledTimes(action === "new paste" ? 1 : 0);
      if (action === "new paste") expect(grid.onEdit.mock.calls[0]![0][0].params.cells[0][0].value).toBe("new");
      if (action === "new cut") {
        expect(grid.onPendingCut).toHaveBeenCalledTimes(1);
        view.selection = selected("review");
        grid.parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
        expect(grid.onEdit.mock.calls[0]![0][0].name).toBe("moveCells");
      }
    } finally { await grid.close(); }
  });

it("accepts the same selection after a refresh and still blocks an intervening workbook edit", async () => {
  const grid = await createGrid();
  const { binding, workbook, view } = grid;
  try {
    const paste = binding.execute("paste", view.selection.range, 0);
    view.selection = selected();
    view.rows = [];
    grid.resolve({ text: "first", data: "" });
    await paste;
    expect(grid.onEdit).toHaveBeenCalledOnce();
    expect(grid.onError).not.toHaveBeenCalled();

    vi.mocked(system.readGridSystemClipboard).mockImplementationOnce(async () => {
      await workbook.commit(workbook.prepare({ baseRevision: 0, operationId: "another-user", commands: [
        { name: "setCells", target: view.selection.range, params: { value: "newer" } }
      ] }).id);
      return { text: "late", data: "" };
    });
    await binding.execute("paste", view.selection.range, 0);
    expect(grid.onEdit).toHaveBeenCalledOnce();
    expect(grid.onError).toHaveBeenCalledOnce();
    expect(workbook.readCell(view.selection.cell).input).toMatchObject({ value: "newer" });
  } finally { await grid.close(); }
});

it("protects a cross-sheet cut when the source rows have since been sorted privately", async () => {
  const grid = await createGrid();
  try {
    const clipboardData = new DataTransfer();
    grid.parent.dispatchEvent(new ClipboardEvent("cut", { clipboardData, cancelable: true }));
    grid.view.projection = createWorkbookRowProjection("orders", [
      { ...parseWorkbookRange("orders", "A2:C3"), destinations: [2, 1] }
    ]);
    grid.view.selection = selected("review");
    grid.parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
    await vi.waitFor(() => expect(grid.onError).toHaveBeenCalledOnce(), { timeout: 300 });
    expect(grid.onEdit).not.toHaveBeenCalled();
    expect(grid.onPendingCut).toHaveBeenCalledTimes(1);
    grid.view.projection = undefined;
    grid.parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
    expect(grid.onEdit).toHaveBeenCalledWith([{ name: "moveCells", target: selected("review").range,
      params: { sourceSheetId: "orders", source: "B2" } }], 0);
  } finally { await grid.close(); }
});

it("does not downgrade a stale cut to a copy on repeated paste, even after a grid remount", async () => {
  const grid = await createGrid();
  const { workbook, parent, view, onEdit, onError } = grid;
  const clipboardData = new DataTransfer();
  let binding = grid.binding;
  try {
    parent.dispatchEvent(new ClipboardEvent("cut", { clipboardData, cancelable: true }));
    await workbook.commit(workbook.prepare({ baseRevision: 0, operationId: "colleague", commands: [
      { name: "setCells", target: view.selection.range, params: { value: "new amount" } }
    ] }).id);
    view.selection = selected("review");
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt === 2) {
        binding.dispose();
        binding = bindGridClipboard({ workbook, parent, onEdit, onError, onHistory: vi.fn(), onSelection: vi.fn() },
          () => view.selection, () => false);
      }
      parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
      await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(attempt));
      expect(onError.mock.lastCall?.[0].message).toContain("重新剪切");
      expect(onEdit).not.toHaveBeenCalled();
    }
    binding.cancelCut();
    parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
    expect(onEdit).toHaveBeenCalledWith([expect.objectContaining({ name: "pasteCells" })], 1);
  } finally { binding.dispose(); await grid.close(); }
});

it("blocks a menu cut when the source changes before the system clipboard finishes writing", async () => {
  const grid = await createGrid();
  const { workbook, binding, parent, view } = grid;
  const clipboardData = new DataTransfer();
  try {
    vi.spyOn(system, "writeGridSystemClipboard").mockImplementationOnce(async (_, payload) => {
      clipboardData.setData(workbookGridClipboardMime, payload.data);
      clipboardData.setData("text/plain", payload.text);
      await workbook.commit(workbook.prepare({ baseRevision: 0, operationId: "colleague", commands: [
        { name: "setCells", target: view.selection.range, params: { value: "new amount" } }
      ] }).id);
    });
    await binding.execute("cut", view.selection.range, 0);
    expect(grid.onPendingCut).not.toHaveBeenCalled();
    expect(grid.onError.mock.lastCall?.[0].message).toContain("重新剪切");
    view.selection = selected("review");
    parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
    expect(grid.onError).toHaveBeenCalledTimes(2);
    expect(grid.onEdit).not.toHaveBeenCalled();
  } finally { await grid.close(); }
});

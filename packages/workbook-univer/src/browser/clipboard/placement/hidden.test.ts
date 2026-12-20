// @vitest-environment happy-dom

import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../../calculation";
import { bindGridClipboard } from "../../clipboard";
import { workbookGridClipboardMime } from "../native-copy";
import { createClipboardCapture } from "../requests/capture";
import { captureGridFormatPainter, planGridFormatPainter } from "../painter";
import { planGridClipboardPaste } from "../plan";
import type { WorkbookGridOptions } from "../../types";

const sheetId = "orders";
/** @param a1 - Worksheet coordinates. @returns Physical cells. */
const range = (a1: string) => parseWorkbookRange(sheetId, a1);
const link = { target: { kind: "worksheet" as const, range: range("A1") } };
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "book", name: "Ledger", sheets: [{
  id: sheetId, name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 10 } },
    { row: 0, column: 1, input: { kind: "value", value: "private-column" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=A1+$A$1" } },
    { row: 1, column: 0, input: { kind: "value", value: "private-row" } },
    { row: 2, column: 0, input: { kind: "value", value: 30 } },
    { row: 2, column: 2, input: { kind: "value", value: "Details" } },
    { row: 1, column: 5, input: { kind: "value", value: "untouched" } }
  ], hyperlinks: [{ row: 2, column: 2, hyperlink: link }],
  formats: [{ row: 0, column: 2, format: { bold: true } }],
  conditionalFormats: [{ id: "high", ranges: [range("C1:C3")], predicate: { kind: "formula", formula: "=C1>5" },
    style: { background: "#FCE8E6" }, stopIfTrue: false }]
}] };

/** @returns An editor with a hidden row and column and a collapsed group of destination columns. */
async function setup() {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  await workbook.commit(workbook.prepare({ operationId: "hide", baseRevision: 0, commands: [
    { name: "setWorksheetDimension", target: range("A2"), params: { axis: "row", hidden: true } },
    { name: "setWorksheetDimension", target: range("B1"), params: { axis: "column", hidden: true } },
    { name: "groupWorksheetAxis", target: range("F1:G1"), params: { axis: "column" } },
    { name: "setWorksheetGroupCollapsed", target: range("F1:G1"), params: { axis: "column", level: 1, collapsed: true } }
  ] }).id);
  const onEdit = vi.fn(), onError = vi.fn(), onPendingCut = vi.fn();
  const parent = document.createElement("div");
  const options: WorkbookGridOptions = { workbook, parent, onEdit, onError, onPendingCut, onSelection: vi.fn(), onHistory: vi.fn() };
  const { capture } = createClipboardCapture(options, () => []);
  return { workbook, options, parent, onEdit, onError, onPendingCut, capture };
}

it("excludes manual and grouped gaps from external and internal copies, including overlapping areas", async () => {
  const { workbook, capture } = await setup();
  try {
    const source = range("A1:C3");
    const copied = capture(source, false, { range: source, ranges: [range("A3:C3"), source] })!;
    expect(copied.text).toBe("10\t20\n30\tDetails");
    expect(JSON.stringify(copied)).not.toMatch(/private-/u);
    expect(copied.displayed).toHaveLength(2);
    expect(capture(range("F1:G3"), false)).toBeUndefined();
    expect(capture(range("A2:D2"), false)).toBeUndefined();
    const commands = planGridClipboardPaste("paste-with-rules", copied.data, copied.text, workbook, range("J5"));
    await workbook.commit(workbook.prepare({ operationId: "rules", baseRevision: 1, commands }).id);
    expect(workbook.readCell({ sheetId, row: 4, column: 10 }).input).toMatchObject({ formula: "=I5+$A$1" });
    expect(workbook.conditionalFormats(sheetId, range("K5"))).toMatchObject([
      { ranges: [range("K5:K6")], predicate: { formula: "=K5>5" } }
    ]);
  } finally { await workbook.close(); }
});

it("keeps formulas, styles, links and undo tied to visible targets across both dimensions", async () => {
  const { workbook, capture } = await setup();
  try {
    const copied = capture(range("A1:C3"), false)!;
    const paste = planGridClipboardPaste("paste-visible", copied.data, copied.text, workbook, range("E1"));
    expect(paste).toMatchObject([{ target: range("E1:H3"), params: { rowOffsets: [0, 2], columnOffsets: [0, 3] } }]);
    await workbook.commit(workbook.prepare({ operationId: "paste", baseRevision: 1, commands: paste }).id);
    expect(workbook.readCell({ sheetId, row: 0, column: 7 }).input).toMatchObject({ formula: "=F1+$A$1" });
    expect(workbook.readFormat({ sheetId, row: 0, column: 7 }).bold).toBe(true);
    expect(workbook.readHyperlink({ sheetId, row: 2, column: 7 })).toEqual(link);
    expect(workbook.readCell({ sheetId, row: 1, column: 5 }).input).toMatchObject({ value: "untouched" });
    await workbook.undo("undo");
    expect(workbook.readCell({ sheetId, row: 0, column: 7 }).input).toBeNull();
    expect(() => planGridClipboardPaste("paste-visible", copied.data, "", workbook, range("E1:I3"))).toThrow(/可见列/);
    expect(() => planGridClipboardPaste("paste-visible", copied.data, "", workbook, range("E1:G3"))).toThrow(/可见列/);
  } finally { await workbook.close(); }
});

it("transposes or repeats a compact copy using the physical origin of each formula", async () => {
  const { workbook, capture } = await setup();
  try {
    const { data } = capture(range("A1:C3"), false)!;
    const transpose = planGridClipboardPaste("paste-transpose", data, "", workbook, range("J5"));
    const repeated = planGridClipboardPaste("paste-visible", data, "", workbook, range("E1:J3"));
    await workbook.commit(workbook.prepare({ operationId: "layout", baseRevision: 1, commands: [...transpose, ...repeated] }).id);
    expect(workbook.readCell({ sheetId, row: 5, column: 9 }).input).toMatchObject({ formula: "=H6+$A$1" });
    expect(workbook.readCell({ sheetId, row: 0, column: 9 }).input).toMatchObject({ formula: "=H1+$A$1" });
    expect(workbook.readHyperlink({ sheetId, row: 2, column: 7 })).toEqual(link);
    expect(workbook.readHyperlink({ sheetId, row: 2, column: 9 })).toEqual(link);
  } finally { await workbook.close(); }
});

it("applies validation, line breaks and missing-field checks at the real visible address", async () => {
  const { workbook } = await setup();
  try {
    await workbook.commit(workbook.prepare({ operationId: "mobile", baseRevision: 1, commands: [
      { name: "setDataValidation", target: range("H1"), params: { type: "mobile" } }
    ] }).id);
    const commands = planGridClipboardPaste("paste-visible", "", '1\t13800138000\n2\t"note\nline"', workbook, range("E1"));
    await workbook.commit(workbook.prepare({ operationId: "paste-text", baseRevision: 2, commands }).id);
    expect(workbook.readCell({ sheetId, row: 0, column: 7 }).input).toEqual({ kind: "value", value: "13800138000" });
    expect(workbook.readFormat({ sheetId, row: 2, column: 7 }).wrap).toBe(true);
    expect(workbook.readFormat({ sheetId, row: 2, column: 5 }).wrap).toBeUndefined();
    expect(() => planGridClipboardPaste("paste-visible", "", [["new", null]], workbook, range("E3"))).toThrow(/已有内容/);
  } finally { await workbook.close(); }
});

it("paints only visible fields and repeats the compact template across partial tiles", async () => {
  const { workbook } = await setup();
  try {
    const source = captureGridFormatPainter(workbook, range("A1:C1"));
    expect(source.indexes).toEqual([[0, 1]]);
    expect(() => captureGridFormatPainter(workbook, range("F1:G3"))).toThrow(/可见/);
    expect(planGridFormatPainter(workbook, source, range("F1:G3"))).toBeUndefined();
    const anchored = planGridFormatPainter(workbook, source, range("E1"))!;
    expect(anchored).toMatchObject({ target: range("E1:H1"), params: { columnOffsets: [0, 3] } });
    const tiled = planGridFormatPainter(workbook, source, range("E1:I3"))!;
    expect(tiled).toMatchObject({ params: { rowOffsets: [0, 2], columnOffsets: [0, 3, 4] } });
    await workbook.commit(workbook.prepare({ operationId: "paint", baseRevision: 1, commands: [tiled] }).id);
    /** @param row - Physical row. @param column - Physical column. @returns Whether the source bold style reached this cell. */
    const bold = (row: number, column: number) => !!workbook.readFormat({ sheetId, row, column }).bold;
    expect([bold(0, 5), bold(0, 6), bold(0, 7), bold(0, 8), bold(1, 7), bold(2, 7)]).toEqual([false, false, true, false, false, true]);
    await workbook.undo("undo");
    expect(bold(0, 7)).toBe(false);
  } finally { await workbook.close(); }
});

it("stops a hidden cut or paste before handing off data, but lets a pending move retry elsewhere", async () => {
  const { workbook, parent, onEdit, onError, onPendingCut, options } = await setup();
  let current = range("A1:C1");
  const binding = bindGridClipboard(options, () => ({ range: current }));
  const clipboardData = new DataTransfer();
  /** @param type - Synthetic clipboard gesture. */
  function dispatch(type: string): void {
    parent.dispatchEvent(new ClipboardEvent(type, { clipboardData, cancelable: true }));
  }
  try {
    dispatch("cut");
    expect(clipboardData.getData(workbookGridClipboardMime)).toBe("");
    expect(onError.mock.calls[0]?.[0].message).toMatch(/隐藏/);
    expect(onPendingCut).not.toHaveBeenCalled();
    current = range("C3:D3");
    dispatch("cut");
    current = range("E3");
    dispatch("paste");
    await Promise.resolve();
    expect(onEdit).not.toHaveBeenCalled();
    expect(onPendingCut).toHaveBeenCalledTimes(1);
    current = range("J5");
    dispatch("paste");
    expect(onEdit).toHaveBeenCalledWith([{ name: "moveCells", target: range("J5:K5"),
      params: { sourceSheetId: sheetId, source: "C3:D3" } }], 1);
    expect(() => planGridClipboardPaste("paste", "", "a\nb", workbook, range("D1"))).toThrow(/隐藏/);
    expect(() => planGridClipboardPaste("paste", "", "12\t13", workbook, range("E4"))).toThrow(/隐藏/);
  } finally { binding.dispose(); await workbook.close(); }
});

// @vitest-environment happy-dom

import { afterEach, expect, it, vi } from "vitest";
import { createWorkbookRowProjection, openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../../calculation";
import { bindGridClipboard } from "../../clipboard";
import type { WorkbookGridOptions } from "../../types";
import { workbookGridClipboardMime } from "../native-copy";
import * as system from "../system";
import { createClipboardCapture } from "./capture";

afterEach(() => { vi.restoreAllMocks(); });

const sheetId = "data";
/** @param a1 - Reference in the data sheet. @returns A single rectangle. */
const range = (a1: string) => parseWorkbookRange(sheetId, a1);
const hyperlink = { target: { kind: "worksheet" as const, range: range("A1") } };
const seed: WorkbookSnapshot = { version: 1, id: "ledger", revision: 0, name: "Ledger", sheets: [
  { id: sheetId, name: "Data", cells: [
    { row: 1, column: 0, input: { kind: "value", value: "001" } },
    { row: 3, column: 0, input: { kind: "value", value: "003" } },
    { row: 8, column: 1, input: { kind: "value", value: "hidden" } },
    { row: 1_048_575, column: 5, input: { kind: "value", value: "too far" } }
  ], hyperlinks: [{ row: 1, column: 0, hyperlink }, { row: 5, column: 1, hyperlink }],
  formats: [{ row: 2, column: 0, format: { bold: true } }] },
  { id: "other", name: "Other", cells: [], hyperlinks: [{ row: 20, column: 0, hyperlink }] }
] };

/** @param editable - Current host permission. @returns A grid with a sparse million-row source. */
async function setup(editable = true) {
  const workbook = await openWorkbook(seed, { isEditable: () => editable });
  const parent = document.createElement("div");
  const onCopiedAxis = vi.fn(), onEdit = vi.fn(), onError = vi.fn(), onPendingCut = vi.fn();
  const options: WorkbookGridOptions = { parent, workbook, onEdit, onError, onCopiedAxis, onPendingCut, onHistory: vi.fn(), onSelection: vi.fn() };
  return { options, workbook, parent, onEdit, onCopiedAxis, onError, onPendingCut };
}

it("copies only sparse heading content but retains the complete insertion source, leading and internal gaps and styles", async () => {
  const { workbook, options, onCopiedAxis, onError } = await setup();
  const original = range("A1:A1048576");
  const write = vi.spyOn(system, "writeGridSystemClipboard").mockResolvedValue(undefined);
  const spy = vi.fn(workbook.readCell), snapshot = vi.fn(workbook.snapshot), layout = vi.fn(workbook.readPresentation!);
  const observed = { ...workbook, readCell: spy, snapshot, readPresentation: layout };
  const binding = bindGridClipboard({ ...options, workbook: observed }, () => ({ range: original, axis: "column" }));
  try {
    expect([...workbook.readContentPositions!(range("A1:B6"))]).toEqual([
      { sheetId, row: 1, column: 0 }, { sheetId, row: 3, column: 0 }, { sheetId, row: 5, column: 1 }
    ]);
    await binding.execute("copy", original, 0, "column");
    expect(onError).not.toHaveBeenCalled();
    expect(onCopiedAxis).toHaveBeenCalledWith({ range: original, axis: "column", revision: 0 });
    const payload = write.mock.calls[0]![1];
    expect(payload.text).toBe("\n001\n\n003");
    expect(JSON.parse(payload.data)).toMatchObject({ source: { rows: [0, 1, 2, 3] }, formats: { styles: expect.arrayContaining([
      expect.objectContaining({ bold: true })
    ]) } });
    expect(spy).toHaveBeenCalledTimes(4);
    expect(snapshot).not.toHaveBeenCalled();
    expect(layout).not.toHaveBeenCalled();
    await binding.execute("copy", range("F1:F1048576"), 0, "column");
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "所选内容过多，系统剪贴板未更新。请缩小选区后重试。" }));
    expect(write).toHaveBeenCalledTimes(1);
    expect(onCopiedAxis).toHaveBeenLastCalledWith({ range: range("F1:F1048576"), axis: "column", revision: 0 });
  } finally { binding.dispose(); await workbook.close(); }
});

it("keeps the selected width and link-only tail, skipping hidden records without shrinking an ordinary rectangle", async () => {
  const { workbook, options } = await setup();
  try {
    await workbook.commit(workbook.prepare({ operationId: "hide", baseRevision: 0, commands: [
      { name: "setWorksheetDimension", target: range("B9"), params: { axis: "row", hidden: true } }
    ] }).id);
    const source = range("A1:C1000");
    const { capture } = createClipboardCapture(options, () => [3]);
    const heading = { range: source, axis: "column" as const };
    const payload = capture(source, false, heading)!;
    expect(payload.source).toEqual(range("A1:C6"));
    expect(payload.text).toBe("\t\t\n001\t\t\n\t\t\n\t\t\n\t\t");
    expect(payload.data).not.toMatch(/hidden|003/u);
    expect(JSON.parse(payload.data).hyperlinks).toMatchObject([{ row: 1, column: 0 }, { row: 4, column: 1 }]);
    expect(capture(range("A1:C11"), false)!.displayed).toHaveLength(9);
    expect(() => capture(source, true, heading)).toThrow(/筛选隐藏/);
    expect(() => createClipboardCapture(options, () => []).capture(source, true, heading)).toThrow(/隐藏或折叠/);
    const blank = range("C1:C1000");
    expect(capture(blank, false, { range: blank, axis: "column" })).toMatchObject({ data: "", text: "" });
  } finally { await workbook.close(); }
});

it("trims in visual order for a private sort, including when an older host does not have the sparse reader", async () => {
  const { workbook, options } = await setup();
  try {
    const source = range("A1:A1000");
    const order = createWorkbookRowProjection(sheetId, [{ ...range("A2:A5"), destinations: [4, 3, 2, 1] }]);
    const filterView = { read: () => null, rows: () => [], rowProjection: () => order };
    const { readContentPositions: _read, ...legacy } = workbook;
    for (const host of [workbook, legacy]) {
      const { capture } = createClipboardCapture({ ...options, workbook: host, filterView }, () => []);
      const selected = { range: source, axis: "column" as const };
      const copy = capture(source, false, selected)!;
      expect(copy.text).toBe("\n\n003\n\n001");
      expect(JSON.parse(copy.data).source.rows).toEqual([0, 4, 3, 2, 1]);
      expect(() => capture(source, true, selected)).toThrow(/个人排序/);
    }
  } finally { await workbook.close(); }
});

it("includes the last visible calculated spill even when the formula lies outside the copied column", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: sheetId, name: "Data", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "=SEQUENCE(3,2)" } }
  ] }] }, { calculation: openUniverWorkbookCalculation });
  try {
    const options = { workbook, parent: document.createElement("div"), onEdit: vi.fn(), onError: vi.fn(),
      onSelection: vi.fn(), onHistory: vi.fn() };
    const source = range("B1:B1000");
    const { capture } = createClipboardCapture(options, () => [2]);
    const copy = capture(source, false, { range: source, axis: "column" })!;
    expect(copy.source).toEqual(range("B1:B2"));
    expect(copy.text).toBe("2\n4");
  } finally { await workbook.close(); }
});

it("allows a viewer to copy a sparse heading without enabling cut or paste", async () => {
  const { workbook, options, parent, onEdit, onError, onPendingCut, onCopiedAxis } = await setup(false);
  const original = range("A1:A1048576");
  const binding = bindGridClipboard(options, () => ({ range: original, axis: "column" }));
  try {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "old content");
    for (const action of ["copy", "cut", "paste"]) {
      parent.dispatchEvent(new ClipboardEvent(action, { clipboardData, cancelable: true }));
    }
    expect(clipboardData.getData("text/plain")).toBe("\n001\n\n003");
    expect(JSON.parse(clipboardData.getData(workbookGridClipboardMime)).cells).toHaveLength(4);
    expect(onCopiedAxis).toHaveBeenCalledWith({ axis: "column", range: original, revision: 0 });
    expect(onPendingCut).not.toHaveBeenCalled();
    expect(onEdit).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  } finally { binding.dispose(); await workbook.close(); }
});

it("supports one menu paste to a partial mounted heading but still fills a same-sized ordinary selection", async () => {
  const { workbook, options, onEdit, onError } = await setup();
  const target = range("H1:H1000");
  vi.spyOn(system, "readGridSystemClipboard").mockResolvedValue({ data: "", text: "10\n20" });
  let heading = true;
  const binding = bindGridClipboard(options, () => ({ range: target, ...(heading && { axis: "column" as const }) }));
  try {
    await binding.execute("paste-values", target, 0);
    heading = false;
    await binding.execute("paste-values", target, 0);
    expect(onError).not.toHaveBeenCalled();
    expect(onEdit.mock.calls.map(([commands]) => commands[0].target)).toEqual([range("H1:H2"), target]);
  } finally { binding.dispose(); await workbook.close(); }
});

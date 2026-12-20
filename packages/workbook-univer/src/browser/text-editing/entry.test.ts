// @vitest-environment happy-dom

import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../calculation";
import type { WorkbookGridSelection } from "../types";
import { captureGridTextEdit, continueGridTextEdit } from "./commit";
import { captureGridSelectionEntry } from "./entry";

/** @param a1 - Range in Orders. @returns Canonical worksheet rectangle. */
const area = (a1: string) => parseWorkbookRange("orders", a1);
const first = { sheetId: "orders", row: 0, column: 1 };
const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "book", name: "Ledger", sheets: [{
  id: "orders", name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 15 } },
    { row: 1, column: 0, input: { kind: "value", value: 25 } },
    { row: 2, column: 0, input: { kind: "value", value: 40 } },
    { row: 1, column: 1, input: { kind: "value", value: "Keep" } }
  ], formats: [{ row: 0, column: 1, format: { bold: true } }], merges: [area("J1:K2")]
}] };

it("continues a draft only on the next revision of the original cell", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const options = { workbook, parent: document.createElement("div"), onEdit: vi.fn(),
    onError: vi.fn(), onHistory: vi.fn(), onSelection: vi.fn() };
  const selection = { cell: first, range: area("B1") };
  /** @returns The cell that kept focus across the pending confirmation. */
  const active = () => selection;
  try {
    const initial = captureGridTextEdit(options, first, false, active);
    const prepared = workbook.prepare({ operationId: "accept", baseRevision: 0, commands: [
      { name: "setCells", target: area("B1"), params: { value: "Revision one" } }
    ] });
    await workbook.commit(prepared.id);
    const next = continueGridTextEdit(options, active, initial);
    expect(next).toMatchObject({ revision: 1, text: { value: "Revision one" } });
    expect(next.entry({ kind: "value", value: 12 })).toHaveLength(1);
    expect(continueGridTextEdit(options, () => null, initial)).toBe(initial);
    expect(continueGridTextEdit(options, () => ({ cell: { ...first, row: 1 }, range: area("B2") }), initial)).toBe(initial);
    // A second intervening revision must leave the original guard in place, even back at the same address.
    await workbook.undo("intervening");
    expect(continueGridTextEdit(options, active, initial)).toBe(initial);
    expect(() => initial.entry({ kind: "value", value: 12 })).toThrow();
  } finally { await workbook.close(); }
});

it("translates from a bottom-right anchor and visits overlapping areas only once", async () => {
  const workbook = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const cell = { ...first, row: 2, column: 2 };
    const selection = { cell, range: area("B3:C3"), ranges: [area("B1:B3"), area("B3:C3")] };
    const visible = vi.fn(workbook.isCellHidden);
    const submit = captureGridSelectionEntry({ ...workbook, isCellHidden: visible }, cell, () => selection, () => []);
    expect(visible).not.toHaveBeenCalled();
    const commands = submit({ kind: "formula", formula: "=$A3+B$2" });
    // One anchor, then each row and column in B1:B3 and C3.
    expect(visible.mock.calls.length).toBeLessThanOrEqual(7);
    expect(commands.map(item => item.target)).toEqual([area("B1:B3"), area("C3")]);
    await workbook.commit(workbook.prepare({ operationId: "union", commands, baseRevision: 0 }).id);
    expect(workbook.readCell(first).input).toMatchObject({ formula: "=$A1+A$2" });
    expect(workbook.readCell(first).result).toMatchObject({ value: 40 });
    expect(workbook.readCell(cell).input).toMatchObject({ formula: "=$A3+B$2" });
    expect(workbook.readCell({ ...cell, row: 1 }).input).toBeNull();
    expect(workbook.readFormat(first).bold).toBe(true);
    await workbook.undo("undo");
    expect(workbook.readCell({ ...first, row: 1 }).input).toMatchObject({ value: "Keep" });
    expect(workbook.readCell(first).input).toBeNull();
    expect(workbook.readCell(cell).input).toBeNull();
  } finally { await workbook.close(); }
});

it("checks only visible writes for permission and rejects the entire batch on revocation", async () => {
  let writable = true;
  const book = await openWorkbook(seed, { authorizeWrite: scopes => scopes.every(scope =>
    scope.endRow === 0 || writable && scope.startRow >= 2) });
  try {
    const selection = { cell: first, range: area("B1:B3") };
    const submit = captureGridSelectionEntry(book, first, () => selection, () => [1]);
    const commands = submit({ kind: "value", value: "00058" });
    const edit = book.prepare({ operationId: "visible", baseRevision: 0, commands });
    writable = false;
    await expect(book.commit(edit.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(0);
    expect(book.readCell(first).input).toBeNull();
    writable = true;
    await book.commit(book.prepare({ operationId: "retry", baseRevision: 0, commands }).id);
    expect(book.readRange(selection.range).cells.map(cell => cell.input)).toMatchObject([
      { value: "00058" }, { value: "Keep" }, { value: "00058" }
    ]);
  } finally { await book.close(); }
});

it("excludes hidden rows and columns, with formula offsets based on real cells", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    await book.commit(book.prepare({ operationId: "hide", baseRevision: 0, commands: [
      { name: "setWorksheetDimension", target: area("C1"), params: { axis: "column", hidden: true } },
      { name: "setWorksheetDimension", target: area("A2"), params: { axis: "row", hidden: true } }
    ] }).id);
    const submit = captureGridSelectionEntry(book, first, () => ({ cell: first, range: area("B1:D3") }), () => []);
    const commands = submit({ kind: "formula", formula: "=A1+$A$2" });
    await book.commit(book.prepare({ operationId: "write", baseRevision: 1, commands }).id);
    expect(book.readCell({ ...first, row: 1 }).input).toMatchObject({ value: "Keep" });
    expect(book.readCell({ ...first, column: 2 }).input).toBeNull();
    expect(book.readCell({ ...first, row: 2, column: 3 }).input).toMatchObject({ formula: "=C3+$A$2" });
  } finally { await book.close(); }
});

it("rejects a changed selection, changed filter or new revision instead of retargeting the draft", async () => {
  const book = await openWorkbook(seed);
  try {
    let selection: WorkbookGridSelection = { cell: first, range: area("B1:B3") };
    let mask: number[] = [];
    const plan = captureGridSelectionEntry(book, first, () => selection, () => mask);
    const input = { kind: "value" as const, value: "approved" };
    selection = { ...selection, ranges: [selection.range, area("G1")] };
    expect(() => plan(input)).toThrow(/已变化/);
    selection = { cell: first, range: area("B1:B3") };
    mask = [1];
    expect(() => plan(input)).toThrow(/已变化/);
    mask = [];
    await book.commit(book.prepare({ operationId: "concurrent", baseRevision: 0, commands: [
      { name: "setCells", target: area("B3"), params: { value: 77 } }
    ] }).id);
    expect(() => plan(input)).toThrow(/已变化/);
    expect(book.readCell({ ...first, row: 2 }).input).toMatchObject({ value: 77 });
  } finally { await book.close(); }
});

it("treats a merge as a single entry and bounds the work before expanding any matrix", async () => {
  const book = await openWorkbook(seed);
  try {
    const cell = { ...first, column: 9 };
    const input = { kind: "value" as const, value: "approved" };
    const single = captureGridSelectionEntry(book, cell, () => ({ cell, range: area("J1:K2") }), () => []);
    expect(single(input)).toMatchObject([{ name: "setCells", target: area("J1") }]);
    const mixed = captureGridSelectionEntry(book, first, () => ({ cell: first, range: area("B1:K2") }), () => []);
    expect(() => mixed(input)).toThrow(/合并/);
    const large = captureGridSelectionEntry(book, first, () => ({ cell: first, range: area("B1:B100001") }), () => []);
    expect(() => large(input)).toThrow(/范围过大/);
    const column = captureGridSelectionEntry(book, first, () => ({ cell: first, range: area("B1:B1000"), axis: "column" }), () => []);
    expect(() => column(input)).toThrow(/整列/);
    expect(book.revision).toBe(0);
  } finally { await book.close(); }
});

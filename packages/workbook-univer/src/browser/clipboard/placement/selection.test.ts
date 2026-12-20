// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { createWorkbookRowProjection, openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../../calculation";
import { copyGridClipboard } from "../payload";
import { planGridClipboardPaste } from "../plan";
import { createGridCut } from "../cut";
import type { WorkbookGridOptions } from "../../types";

/** @param a1 - Range on the test sheet. @returns Its physical rectangle. */
const range = (a1: string) => parseWorkbookRange("orders", a1);
const link = { target: { kind: "worksheet" as const, range: range("A1") } };
const seed: WorkbookSnapshot = {
  version: 1, revision: 0, id: "book", name: "Ledger", sheets: [{
    id: "orders", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: 20 } },
      { row: 1, column: 0, input: { kind: "value", value: 40 } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=$A1+A$1" } },
      { row: 0, column: 2, input: { kind: "value", value: "Details" } },
      { row: 1, column: 1, input: { kind: "value", value: 7 } },
      { row: 2, column: 4, input: { kind: "value", value: "Original" } },
      { row: 3, column: 5, input: { kind: "value", value: "Replace" } }
    ],
    hyperlinks: [{ row: 0, column: 2, hyperlink: link }],
    merges: [range("J1:K2"), range("J5:K5")],
    formats: [{ row: 0, column: 1, format: { bold: true, numberFormat: "0.00" } }],
    conditionalFormats: [{ id: "high", ranges: [range("B1:B2")], predicate: { kind: "formula", formula: "=B1>5" },
      style: { background: "#FCE8E6" }, stopIfTrue: false }]
  }]
};

it("repeats a two-dimensional copy with translated formulas, blanks, formats and hyperlinks in one reversible edit", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const before = book.snapshot();
    const { data, text } = copyGridClipboard([range("B1:C2")], book, 100);
    const target = range("E3:H6");
    const commands = planGridClipboardPaste("paste", data, text, book, target);
    expect(commands).toMatchObject([{ name: "pasteCells", target }]);
    await book.commit(book.prepare({ operationId: "repeat", baseRevision: 0, commands }).id);
    for (const [row, column, formula] of [[2, 4, "=$A3+D$1"], [2, 6, "=$A3+F$1"],
      [4, 4, "=$A5+D$1"], [4, 6, "=$A5+F$1"]] as const) {
      const address = { sheetId: "orders", row, column };
      expect(book.readCell(address).input).toEqual({ kind: "formula", formula });
      expect(book.readFormat(address)).toMatchObject({ bold: true, numberFormat: "0.00" });
      expect(book.readHyperlink({ ...address, column: column + 1 })).toEqual(link);
      expect(book.readCell({ ...address, row: row + 1 }).input).toMatchObject({ value: 7 });
      expect(book.readCell({ ...address, row: row + 1, column: column + 1 }).input).toBeNull();
    }
    const after = book.snapshot();
    await book.undo("undo-repeat");
    expect(book.snapshot().sheets).toEqual(before.sheets);
    await book.redo("redo-repeat");
    expect(book.snapshot().sheets).toEqual(after.sheets);
  } finally { await book.close(); }
});

it("honors explicit rectangular boundaries and never expands a heading into an entire sheet", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    for (const selection of ["E3:F5", "E3:E4", "E3:G4"]) {
      expect(() => planGridClipboardPaste("paste", "", "1\t2\n3\t4", book, range(selection))).toThrow(/选区/);
    }
    expect(() => planGridClipboardPaste("paste", "", "1", book, range("A1:A100001"))).toThrow(/较小/);
    expect(planGridClipboardPaste("paste", "", "1\n2", book, range("E1:E1048576"))[0]!.target).toEqual(range("E1:E2"));
    expect(planGridClipboardPaste("paste", "", "1\t2", book, range("E3"))[0]!.target).toEqual(range("E3:F3"));
    expect(planGridClipboardPaste("paste", "", "1", book, range("J1:K2"))[0]!.target).toEqual(range("J1"));
    expect(() => planGridClipboardPaste("paste", "", "1", book, range("I1:K2"))).toThrow(/合并/);
    expect(planGridClipboardPaste("paste-visible", "", "1", book, range("J4:K6"), undefined, [4])[0]!.params)
      .toMatchObject({ rowOffsets: [0, 2] });
    expect(() => planGridClipboardPaste("paste-visible", "", "1\n2", book, range("E2:E5"), undefined, [2])).toThrow(/可见行数/);
    expect(() => planGridClipboardPaste("paste", "", "x".repeat(2000), book, range("A10:A10010"))).toThrow(/单次粘贴范围/);
    expect(book.revision).toBe(0);
  } finally { await book.close(); }
});

it("checks source metadata against the copied rectangle before expanding it", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const { data, text } = copyGridClipboard([range("B1")], book, 100);
    /** @param override - Invalid metadata from another clipboard producer. @returns Planned commands if accepted. */
    const paste = (override: object) => planGridClipboardPaste("paste", JSON.stringify({ ...JSON.parse(data), ...override }),
      text, book, range("E3:H6"));
    expect(() => paste({ hyperlinks: [{ row: 1, column: 1, hyperlink: link }] })).toThrow(/链接位置/);
    expect(() => paste({ source: { rows: [0, 1], startColumn: 0 } })).toThrow(/源位置/);
    expect(() => paste({ formats: { styles: [{}], indexes: [[0, 0]] } })).toThrow(/格式记录/);
    expect(book.revision).toBe(0);
  } finally { await book.close(); }
});

it("places visible copies by physical row and protects the last write through commit", async () => {
  let writable = true;
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: scopes => writable || scopes.every(r => r.endRow < 4) });
  try {
    const { data, text } = copyGridClipboard([range("B1")], book, 100);
    const commands = planGridClipboardPaste("paste-visible", data, text, book, range("E2:E5"), undefined, [2]);
    expect(commands[0]?.params).toMatchObject({ rowOffsets: [0, 2, 3] });
    const edit = book.prepare({ operationId: "visible", baseRevision: 0, commands });
    writable = false;
    await expect(book.commit(edit.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(0);
    writable = true;
    await book.commit(book.prepare({ operationId: "retry", baseRevision: 0, commands }).id);
    expect(book.readRange(range("E2:E5")).cells.map(cell => cell.input)).toMatchObject([
      { formula: "=$A2+D$1" }, { value: "Original" }, { formula: "=$A4+D$1" }, { formula: "=$A5+D$1" }
    ]);
  } finally { await book.close(); }
});

it("moves a cut once, never overwrites outside a smaller selection and permits a retry", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const writes: unknown[] = [];
    const options: WorkbookGridOptions = { workbook: book, parent: document.createElement("div"),
      onEdit: commands => { writes.push(commands); }, onError: () => {}, onHistory: () => {}, onSelection: () => {} };
    const cut = createGridCut(options, () => []);
    cut.begin(range("B1:C2"), "token", 0);
    const original = cut.read("token")!;
    await expect(cut.apply(original, range("E3:E4"), 0)).rejects.toThrow(/选区/);
    expect(cut.read("token")).toBe(original);
    await cut.apply(original, range("E3:H6"), 0);
    expect(writes).toMatchObject([[{ name: "moveCells", target: range("E3:F4") }]]);
    expect(cut.read("token")).toBeUndefined();
  } finally { await book.close(); }
});

it("covers only the repeated rule columns and undoes the rule with the pasted cells", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const before = book.snapshot();
    const { data, text } = copyGridClipboard([range("B1:C2")], book, 100);
    const commands = planGridClipboardPaste("paste-with-rules", data, text, book, range("E3:H6"));
    expect(commands[1]).toMatchObject({ name: "setConditionalFormat", params: {
      ranges: ["E3:E6", "G3:G6"], predicate: { formula: "=E3>5" } } });
    await book.commit(book.prepare({ operationId: "rules", baseRevision: 0, commands }).id);
    expect(book.conditionalFormats("orders")).toHaveLength(2);
    await book.undo("undo-rules");
    expect(book.snapshot().sheets).toEqual(before.sheets);
    expect(() => planGridClipboardPaste("paste-with-rules", data, text, book, range("E3:JB4"))).toThrow(/条件格式过多/);
  } finally { await book.close(); }
});

it("maps links, references and styles by the original axes before repeating a transposed copy", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const { data, text } = copyGridClipboard([range("B1:C1")], book, 100);
    const commands = planGridClipboardPaste("paste-transpose", data, text, book, range("E3:F6"));
    await book.commit(book.prepare({ operationId: "swap", baseRevision: 0, commands }).id);
    expect(book.readCell({ sheetId: "orders", row: 4, column: 5 }).input).toMatchObject({ formula: "=$A5+E$1" });
    expect(book.readFormat({ sheetId: "orders", row: 4, column: 5 }).bold).toBe(true);
    expect(book.readHyperlink({ sheetId: "orders", row: 5, column: 5 })).toEqual(link);
    expect(book.readHyperlink({ sheetId: "orders", row: 3, column: 4 })).toEqual(link);
  } finally { await book.close(); }
});

it("keeps the displayed repetition order through a private sort and rebases to the physical cells", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const order = createWorkbookRowProjection("orders", [{ ...range("E3:F6"), destinations: [5, 4, 3, 2] }]);
    const view = { read: () => null, rows: () => [], rowProjection: () => order };
    const { data, text } = copyGridClipboard([range("B1:C2")], book, 100);
    const commands = planGridClipboardPaste("paste", data, text, book, range("E3:F6"), undefined, [], view);
    await book.commit(book.prepare({ operationId: "sorted", baseRevision: 0, commands }).id);
    expect(book.readRange(range("E3:E6")).cells.map(cell => cell.input)).toMatchObject([
      { value: 7 }, { formula: "=$A4+D$1" }, { value: 7 }, { formula: "=$A6+D$1" }
    ]);
    expect(book.readHyperlink({ sheetId: "orders", row: 5, column: 5 })).toEqual(link);
  } finally { await book.close(); }
});

it("does not replace literals in formulas-only mode or evaluate external value strings", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  try {
    const { data, text } = copyGridClipboard([range("B1:C1")], book, 100);
    const commands = planGridClipboardPaste("paste-formulas", data, text, book, range("E3:F4"));
    await book.commit(book.prepare({ operationId: "formulas", baseRevision: 0, commands }).id);
    expect(book.readCell({ sheetId: "orders", row: 3, column: 5 }).input).toMatchObject({ value: "Replace" });
    expect(book.readCell({ sheetId: "orders", row: 3, column: 4 }).input).toMatchObject({ formula: "=$A4+D$1" });
    const tsv = "=B1+$A$1";
    expect(planGridClipboardPaste("paste-values", "", tsv, book, range("E1:E2"))[0]!.params).toMatchObject({
      cells: [[{ kind: "value", value: tsv }], [{ kind: "value", value: tsv }]]
    });
    expect(planGridClipboardPaste("paste", "", tsv, book, range("E1:E2"))[0]!.params).toMatchObject({
      cells: [[{ formula: tsv }], [{ formula: "=B2+$A$1" }]]
    });
  } finally { await book.close(); }
});

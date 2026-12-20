import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../../../index";

const seed: WorkbookSnapshot = { id: "ledger", version: 1, revision: 0, name: "Ledger", sheets: [
  { id: "orders", name: "Orders", cells: [1, 2, 3].flatMap((value, row) => [
    { row, column: 0, input: { kind: "value" as const, value } },
    { row, column: 1, input: { kind: "value" as const, value: value * 10 } }
  ]), validations: [
    { range: parseWorkbookRange("orders", "D1:E1048576"),
      definition: { type: "list", source: { kind: "range", a1: "$A1:$B1", relative: true }, dropdown: true } },
    { range: parseWorkbookRange("orders", "G1:G10"), definition: { type: "list", source: { kind: "range", a1: "A2:B2" } } },
    { range: parseWorkbookRange("orders", "H1"), definition: { type: "list", source: { kind: "range", a1: "A1:A3" } } }
  ] },
  { id: "review", name: "Review", cells: [] }
] };

it("projects mixed dropdown references onto only the affected row of a full column and restores it in one step", async () => {
  const book = await openWorkbook(seed);
  /** @param row - One-based worksheet row. @param column - Zero-based column. @returns Current validation choices. */
  const list = (row: number, column = 3) => book.validationAt({ sheetId: "orders", row: row - 1, column })?.options;
  try {
    const original = book.snapshot();
    const candidate = book.prepare({ operationId: "move", baseRevision: 0, commands: [
      { name: "moveCells", target: parseWorkbookRange("review", "C8:D8"), params: { sourceSheetId: "orders", source: "A2:B2" } }
    ] });
    await book.commit(candidate.id);
    expect([list(1), list(2), list(3), list(2, 4), list(1, 6)]).toEqual([[1, 10], [2, 20], [3, 30], [2, 20], [2, 20]]);
    expect(book.dataValidations("orders")).toHaveLength(5);
    expect(book.validationAt({ sheetId: "orders", row: 1, column: 3 })?.rule.definition).toMatchObject({
      source: { kind: "range", sheetId: "review", relative: true, a1: "$C8:$D8" }
    });
    expect(book.validationAt({ sheetId: "orders", row: 0, column: 7 })?.rule.definition).toMatchObject({ source: { a1: "A1:A3" } });
    await book.undo("undo-move");
    expect(book.snapshot().sheets).toEqual(original.sheets);
    await book.redo("redo-move");
    expect(list(2)).toEqual([2, 20]);
  } finally { await book.close(); }
});

it("retains a change of owner even when a source keeps its A1 spelling on another worksheet", async () => {
  const book = await openWorkbook(seed);
  try {
    await book.commit(book.prepare({ operationId: "same-a1", baseRevision: 0, commands: [
      { name: "moveCells", target: parseWorkbookRange("review", "A2:B2"), params: { sourceSheetId: "orders", source: "A2:B2" } }
    ] }).id);
    const entry = book.validationAt({ sheetId: "orders", row: 0, column: 6 });
    expect(entry?.rule.definition).toMatchObject({ source: { a1: "A2:B2", sheetId: "review" } });
    expect(entry?.options).toEqual([2, 20]);
  } finally { await book.close(); }
});

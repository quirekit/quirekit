import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../calculation";

const seed: WorkbookSnapshot = {
  id: "book", name: "Review", version: 1, revision: 0, sheets: [
    { id: "records", name: "Records", cells: [
      ...[50, 150, 200].flatMap((value, index) => [
        { row: index + 1, column: 1, input: { kind: "value" as const, value: index === 1 ? "Done" : "Review" } },
        { row: index + 1, column: 2, input: { kind: "value" as const, value } }
      ]),
      { row: 0, column: 7, input: { kind: "formula", formula: "=RAND()" } }
    ] },
    { id: "limits", name: "Limits", cells: [{ row: 0, column: 0, input: { kind: "value", value: 100 } }] }
  ]
};
const target = parseWorkbookRange("records", "A2:C4");
const threshold = parseWorkbookRange("limits", "A1");
const random = { sheetId: "records", row: 0, column: 7 };
const predicate = '=AND($B2="Review",$C2>=Limits!$A$1)';

it("filters and stably sorts by the effective icon, including no icon and a recalculated threshold", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const body = parseWorkbookRange("records", "A1:C5");
  const sample = parseWorkbookRange("records", "C2:C5");
  const middle = { set: "3Arrows", index: 1 };
  try {
    await commit(book, { name: "setCells", target: parseWorkbookRange("records", "B5"), params: { value: "Review" } });
    await commit(book, { name: "setConditionalFormat", target: parseWorkbookRange("records", "C2:C4"), params: {
      predicate: { kind: "iconSet", set: "3Arrows", reverse: true, showValue: false, thresholds: [
        { type: "number", value: 50, inclusive: true }, { type: "formula", formula: "=Limits!$A$1+50", inclusive: false }
      ] }
    } });
    expect(book.filterIconChoices(sample)).toEqual([
      { icon: null, count: 1 }, { icon: { set: "3Arrows", index: 0 }, count: 1 }, { icon: middle, count: 2 }
    ]);
    await commit(book, { name: "setWorksheetFilter", target: body, params: { columns: [
      { column: "B", rule: { kind: "values", values: ["Review"], blanks: false } },
      { column: "C", rule: { kind: "icon", icons: [middle, null] } }
    ] } });
    expect(book.filteredRows("records")).toEqual([2, 3]);
    await commit(book, { name: "setCells", target: threshold, params: { value: 200 } });
    await commit(book, { name: "reapplyWorksheetFilter", target: body, params: {} });
    expect(book.filteredRows("records")).toEqual([2]);
    const keys = [{ column: "C", icon: null, position: "first" }];
    await commit(book, { name: "sortRows", target: body, params: { header: true, keys } });
    expect(book.snapshot().sheets[0]?.sorts?.filter?.keys).toEqual(keys);
    expect(book.readRange(sample).cells.map(cell => cell.result)).toEqual(
      [null, 150, 50, 200].map(value => ({ status: "value", value }))
    );
    expect(book.filteredRows("records")).toEqual([2]);
    await book.undo("undo-icon-sort");
    expect(book.readRange(sample).cells.map(cell => cell.result)).toEqual(
      [50, 150, 200, null].map(value => ({ status: "value", value }))
    );
    await book.undo("undo-icon-reapply");
    expect(book.filteredRows("records")).toEqual([2, 3]);
  } finally { await book.close(); }
});

it("resolves conditional icons at exact thresholds, through precedence and source changes", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const area = parseWorkbookRange("records", "C2:C5");
  const formula = "=Limits!$A$1+50";
  /** @param row - Physical worksheet row. @returns Its displayed icon. */
  const icon = (row: number) => book.readConditionalIcon({ sheetId: "records", row, column: 2 });
  try {
    await commit(book, { name: "setConditionalFormat", target: area, params: {
      id: "arrows", predicate: { kind: "iconSet", set: "3Arrows", reverse: true, showValue: false, thresholds: [
        { type: "number", value: 50, inclusive: true }, { type: "formula", formula, inclusive: false }
      ] }
    } });
    expect([icon(1), icon(2), icon(3), icon(4)]).toEqual([
      { set: "3Arrows", index: 1, showValue: false }, { set: "3Arrows", index: 1, showValue: false },
      { set: "3Arrows", index: 0, showValue: false }, undefined
    ]);
    await commit(book, { name: "setConditionalFormat", target: parseWorkbookRange("records", "C3"), params: {
      id: "block", predicate: { kind: "formula", formula: "=TRUE()" }, style: { background: "#FFEEDD" }, stopIfTrue: true
    } });
    expect(icon(2)).toBeUndefined();
    expect(icon(3)?.index).toBe(0);
    await book.undo("restore-icon");
    expect(icon(2)?.index).toBe(1);
    await commit(book, { name: "setCells", target: threshold, params: { value: 60 } });
    expect(icon(2)?.index).toBe(0);
    await book.undo("restore-icon-threshold");
    expect(icon(2)?.index).toBe(1);
    await commit(book, { name: "insertRows", target: threshold, params: {} });
    expect(book.conditionalFormats("records")[0]?.predicate).toMatchObject({
      thresholds: [{ type: "number" }, { type: "formula", formula: "=Limits!$A$2+50" }]
    });
    expect(icon(2)?.index).toBe(1);
  } finally { await book.close(); }
});

it("matches text patterns and row-relative formula operands through the same priority and revision", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const area = parseWorkbookRange("records", "B2:B5");
  const pink = { background: "#E3AAA0" }, green = { background: "#70CC90" };
  const point = { sheetId: "records", row: 1, column: 1 };
  try {
    await commit(book, { name: "setCells", target: parseWorkbookRange("records", "D2:D5"),
      params: { cells: ["RE", "DO", "XX", "XX"].map(value => [{ kind: "value", value }]) } });
    await commit(book, { name: "setConditionalFormat", target: area, params: {
      id: "wildcard", predicate: { kind: "text", operator: "contains", operand: { kind: "literal", value: "v?e" } }, style: pink
    } }, { name: "setConditionalFormat", target: area, params: {
      id: "prefix", predicate: { kind: "text", operator: "beginsWith", operand: { kind: "formula", formula: "=$D2" } },
      style: green, stopIfTrue: true
    } });
    expect(book.conditionalPreviewMatches("records", "wildcard")).toEqual({ 0: { 0: true }, 2: { 0: true } });
    expect(book.conditionalPreviewMatches("records", "prefix")).toEqual({ 0: { 0: true }, 1: { 0: true } });
    expect(book.readConditionalColors(point)?.fill).toBe(green.background);
    await commit(book, { name: "setCells", target: parseWorkbookRange("records", "D2"), params: { value: "XX" } });
    expect(book.readConditionalColors(point)?.fill).toBe(pink.background);
    await book.undo("undo-text-source");
    expect(book.readConditionalColors(point)?.fill).toBe(green.background);
    await commit(book, { name: "insertColumns", target: parseWorkbookRange("records", "D2"), params: {} });
    expect(book.conditionalFormats("records")[0]?.predicate).toMatchObject({ operand: { formula: "=$E2" } });
    expect(book.readConditionalColors(point)?.fill).toBe(green.background);
  } finally { await book.close(); }
});

it("recalculates one numeric threshold per expression and preserves its references across worksheet edits", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const range = parseWorkbookRange("records", "C2:C3");
  const point = { sheetId: "records", row: 1, column: 2 };
  const formula = "=Limits!$A$1";
  try {
    await commit(book, { name: "setConditionalFormat", target: range, params: {
      id: "scale", ranges: ["C2:C3", "H8"], predicate: { kind: "colorScale", stops: [
        { type: "number", value: 0, color: "#000000" }, { type: "formula", formula, color: "#FFFFFF" }
      ] }
    } }, { name: "setConditionalFormat", target: range, params: {
      id: "bar", predicate: { kind: "dataBar", minimum: { type: "formula", formula: "=ROW()-2" }, maximum: { type: "formula", formula },
        color: "#2276A0", axis: "none", gradient: false, showValue: true }
    } });
    expect(book.conditionalThreshold("records", "bar", "=ROW()-2")).toBe(0);
    expect(book.conditionalThreshold("records", "bar", formula)).toBe(100);
    expect(book.readConditionalColors(point)?.fill).toBe("#808080");

    await commit(book, { name: "setCells", target: threshold, params: { value: 200 } });
    expect(book.conditionalThreshold("records", "bar", formula)).toBe(200);
    expect(book.readConditionalColors(point)?.fill).toBe("#404040");
    await book.undo("undo-number");
    expect(book.readConditionalColors(point)?.fill).toBe("#808080");
    await commit(book, { name: "insertRows", target: threshold, params: {} });
    expect(book.conditionalThreshold("records", "bar", "=Limits!$A$2")).toBe(100);
    expect(book.conditionalThreshold("records", "bar", formula)).toBeUndefined();
    expect(book.readConditionalColors(point)?.fill).toBe("#808080");

    await commit(book, { name: "setCells", target: parseWorkbookRange("limits", "A2"), params: { value: "invalid" } });
    expect(book.conditionalThreshold("records", "bar", "=Limits!$A$2")).toBeNull();
    expect(book.readConditionalColors(point)).toBeUndefined();
    await book.undo("undo-invalid-bound");
    expect(book.readConditionalColors(point)?.fill).toBe("#808080");
  } finally { await book.close(); }
});

it("uses the manual calculation cache for numeric thresholds and ignores nonscalar results", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const range = parseWorkbookRange("records", "C2:C3");
  const cached = "=Limits!$B$1";
  const invalid = ["=1/0", "=FALSE()", "=$C$2:$C$4"];
  try {
    await commit(book, { name: "setCells", target: parseWorkbookRange("limits", "B1"), params: { formula: "=A1*2" } });
    await commit(book, { name: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual" } });
    await commit(book, ...[cached, ...invalid].map((formula, index) => ({ name: "setConditionalFormat", target: range, params: {
      id: `scale-${index}`, predicate: { kind: "colorScale", stops: [
        { type: "number", value: 0, color: "#000000" }, { type: "formula", formula, color: "#FFFFFF" }
      ] }
    } })));
    expect(book.conditionalThreshold("records", "scale-0", cached)).toBe(200);
    for (const [index, formula] of invalid.entries()) expect(book.conditionalThreshold("records", `scale-${index + 1}`, formula)).toBeNull();
    await commit(book, { name: "setCells", target: threshold, params: { value: 150 } });
    expect(book.conditionalThreshold("records", "scale-0", cached)).toBe(200);
    await commit(book, { name: "recalculate", target: "workbook", params: { sheetId: "limits" } });
    expect(book.conditionalThreshold("records", "scale-0", cached)).toBe(300);
    await book.undo("undo-manual-calculation");
    expect(book.conditionalThreshold("records", "scale-0", cached)).toBe(200);
  } finally { await book.close(); }
});

let operation = 0;
/** @param book - Session under test. @param commands - Next ordered native edits. @returns Its commit receipt. */
function commit(book: WorkbookSession, ...commands: Parameters<WorkbookSession["prepare"]>[0]["commands"]) {
  return book.commit(book.prepare({ baseRevision: book.revision, operationId: "condition-" + ++operation, commands }).id);
}

it("projects live formula conditions, keeps volatile values during rule edits and restores removed rules", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const props = { id: "review", predicate: { kind: "formula", formula: predicate }, style: { background: "#FCE8E6" }, stopIfTrue: true };
  try {
    const initial = book.readCell(random).result;
    await commit(book, { name: "setConditionalFormat", target, params: props });
    const lastRow = { 2: { 0: true, 1: true, 2: true } };
    expect(book.conditionalPreviewMatches("records", "review")).toEqual(lastRow);
    expect(book.readCell(random).result).toEqual(initial);
    await commit(book, { name: "setCells", target: threshold, params: { value: 40 } });
    expect(book.conditionalPreviewMatches("records", "review")).toEqual({ 0: { 0: true, 1: true, 2: true }, ...lastRow });
    await commit(book, { name: "setConditionalFormat", target, params: { ...props, predicate: { kind: "formula", formula: "=1/0" } } });
    expect(book.conditionalPreviewMatches("records", "review")).toEqual({});
    await book.undo("restore-matching-rule");
    expect(book.conditionalPreviewMatches("records", "review")).toEqual({ 0: { 0: true, 1: true, 2: true }, ...lastRow });
    await commit(book, { name: "removeConditionalFormat", target, params: { id: "review" } });
    expect(book.conditionalPreviewMatches("records", "review")).toBeUndefined();
    await commit(book, { name: "setCells", target: threshold, params: { formula: "=75*2" } },
      { name: "setConditionalFormat", target, params: props });
    expect(book.conditionalPreviewMatches("records", "review")).toEqual(lastRow);
    await book.undo("restore-input-and-rule");
    expect(book.conditionalPreviewMatches("records", "review")).toBeUndefined();
    expect(book.readCell({ sheetId: "limits", row: 0, column: 0 }).result).toEqual({ status: "value", value: 40 });
  } finally { await book.close(); }
});

it("moves condition references with structure and rechecks authority across sheets", async () => {
  let limitSheetOnly = false;
  const book = await openWorkbook(seed, {
    calculation: openUniverWorkbookCalculation,
    authorizeWrite: ranges => !limitSheetOnly || ranges.every(range => range.sheetId === "limits")
  });
  try {
    await commit(book, { name: "setConditionalFormat", target, params: {
      id: "review", predicate: { kind: "formula", formula: predicate }, style: { background: "#FCE8E6" }
    } });
    const shift = { name: "insertRows", target: threshold, params: {} };
    limitSheetOnly = true;
    await expect(async () => commit(book, shift)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(1);
    limitSheetOnly = false;
    await commit(book, shift);
    expect(book.conditionalFormats("records")[0]?.predicate).toEqual({
      kind: "formula", formula: '=AND($B2="Review",$C2>=Limits!$A$2)'
    });
    const lastRow = { 2: { 0: true, 1: true, 2: true } };
    expect(book.conditionalPreviewMatches("records", "review")).toEqual(lastRow);
    await commit(book, { name: "renameWorksheet", target: threshold, params: { name: "New Limits" } });
    expect(book.conditionalFormats("records")[0]?.predicate).toEqual({
      kind: "formula", formula: '=AND($B2="Review",$C2>=\'New Limits\'!$A$2)'
    });
    expect(book.conditionalPreviewMatches("records", "review")).toEqual(lastRow);
    await commit(book, { name: "insertRows", target: parseWorkbookRange("records", "A2"), params: {} });
    expect(book.conditionalFormats("records")[0]).toMatchObject({
      ranges: [parseWorkbookRange("records", "A3:C5")], predicate: { formula: '=AND($B3="Review",$C3>=\'New Limits\'!$A$2)' }
    });
    expect(book.conditionalPreviewMatches("records", "review")).toEqual(lastRow);
    await book.undo("restore-condition-location");
    expect(book.conditionalFormats("records")[0]?.ranges).toEqual([target]);
  } finally { await book.close(); }
});

it("keeps matching positions when shifting a reference past the end of a worksheet", async () => {
  const book = await openWorkbook({
    ...seed,
    sheets: [{ id: "records", name: "Records", cells: [{ row: 1_048_574, column: 0, input: { kind: "value", value: 7 } }] }]
  }, { calculation: openUniverWorkbookCalculation });
  try {
    const range = parseWorkbookRange("records", "B2:B4");
    const format = { id: "boundary", style: { background: "#FCE8E6" } };
    await commit(book, { name: "setConditionalFormat", target: range, params: {
      ...format, predicate: { kind: "formula", formula: "=A1048575=7" }
    } });
    expect(book.conditionalPreviewMatches("records", "boundary")).toEqual({ 0: { 0: true } });
    await commit(book, { name: "setConditionalFormat", target: range, params: {
      ...format, predicate: { kind: "formula", formula: "=IFERROR(A1048575=7,TRUE())" }
    } });
    expect(book.conditionalPreviewMatches("records", "boundary")).toEqual({ 0: { 0: true }, 2: { 0: true } });
  } finally { await book.close(); }
});

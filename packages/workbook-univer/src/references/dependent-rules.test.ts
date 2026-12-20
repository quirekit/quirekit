import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const options = parseWorkbookRange("orders", "B2:B8");
const amount = parseWorkbookRange("orders", "C2:C8");
const input = { sheetId: "orders", row: 1, column: 2 };
const destination = parseWorkbookRange("archive", "E5:F6");
const move: WorkbookCommandCall = { name: "moveCells", target: destination, params: { sourceSheetId: "terms", source: "A1:B2" } };
const seed: WorkbookSnapshot = {
  id: "rules", version: 1, name: "Ledger", revision: 0, sheets: [
    { id: "terms", name: "Terms", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Pending" } },
      { row: 1, column: 0, input: { kind: "value", value: "Paid" } },
      { row: 0, column: 1, input: { kind: "value", value: 100 } }
    ] },
    { id: "archive", name: "O'Brien", cells: [] },
    { id: "orders", name: "Orders", cells: [{ row: 1, column: 2, input: { kind: "value", value: 75 } }],
      validations: [
        { range: options, definition: { type: "list", source: { kind: "range", sheetId: "terms", a1: "A1:A2" }, alert: { level: "stop" } } },
        { range: amount, definition: { type: "custom", formula: "=C2<=Terms!$B$1", allowBlank: true, alert: { level: "stop" } } }
      ],
      conditionalFormats: [{ id: "near", ranges: [amount], predicate: { kind: "formula", formula: "=C2>Terms!$B$1*0.8" },
        style: { background: "#FCE8E6" }, stopIfTrue: false }]
    }
  ]
};

it("keeps dropdown options, validation and highlights tied to a relocated source, with one history step", async () => {
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
  const dropdown = { ...input, column: 1 };
  try {
    const before = book.snapshot();
    expect(book.validationAt(dropdown)?.options).toEqual(["Pending", "Paid"]);
    expect(book.conditionalPreviewMatches("orders", "near")).toEqual({});
    const candidate = book.prepare({ operationId: "terms", baseRevision: 0, commands: [move] });
    expect(candidate.validationChanges?.[0]?.after).toMatchObject([
      { range: options, definition: { source: { kind: "range", sheetId: "archive", a1: "E5:E6" } } },
      { range: amount, definition: { formula: "=C2<='O''Brien'!$F$5" } }
    ]);
    expect(candidate.conditionalFormatChanges?.[0]?.after).toMatchObject([
      { ranges: [amount], predicate: { formula: "=C2>'O''Brien'!$F$5*0.8" } }
    ]);
    await book.commit(candidate.id);
    expect(book.validationAt(dropdown)?.options).toEqual(["Pending", "Paid"]);
    expect(book.conditionalPreviewMatches("orders", "near")).toEqual({});
    await book.undo("undo-move");
    expect(book.snapshot().sheets).toEqual(before.sheets);
    await book.redo("redo-move");
    expect(book.validationAt(dropdown)?.options).toEqual(["Pending", "Paid"]);
    await book.commit(book.prepare({ operationId: "limit", baseRevision: book.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("archive", "F5"), params: { value: 90 } },
      { name: "setCells", target: parseWorkbookRange("archive", "E6"), params: { value: "Settled" } },
      { name: "setCells", target: parseWorkbookRange("orders", "B2"), params: { value: "Settled" } }
    ] }).id);
    expect(book.conditionalPreviewMatches("orders", "near")).toEqual({ 0: { 0: true } });
    expect(book.validationAt(dropdown)?.options).toEqual(["Pending", "Settled"]);
    const invalid = book.prepare({ operationId: "over", baseRevision: book.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("orders", "C2"), params: { value: 95 } }
    ] });
    await expect(book.commit(invalid.id)).rejects.toMatchObject({ code: "validation-blocked" });
    expect(book.readCell(input).input).toMatchObject({ value: 75 });
  } finally { await book.close(); }
}, 15_000);

it("splits relative predicates at the affected rows without redirecting unrelated checks or the input itself", async () => {
  const area = parseWorkbookRange("orders", "C2:C4");
  const book = await openWorkbook({ ...seed, sheets: [
    { id: "orders", name: "Orders", cells: [10, 20, 30].flatMap((value, i) => [
      { row: i + 1, column: 0, input: { kind: "value" as const, value } },
      { row: i + 1, column: 2, input: { kind: "value" as const, value: 15 } }
    ]), validations: [{ range: area, definition: { type: "custom", formula: "=C2<=$A2", alert: { level: "stop" } } }],
    conditionalFormats: [{ id: "over", ranges: [area], predicate: { kind: "formula", formula: "=C2>$A2" },
      style: { background: "#FCE8E6" }, stopIfTrue: true }] },
    { id: "archive", name: "Log", cells: [] }
  ] }, { calculation: openUniverWorkbookCalculation });
  try {
    const initial = book.snapshot();
    await book.commit(book.prepare({ operationId: "partial", baseRevision: 0, commands: [
      { name: "moveCells", target: parseWorkbookRange("archive", "B6"), params: { sourceSheetId: "orders", source: "A3" } }
    ] }).id);
    expect(book.dataValidations("orders").map(r => r.definition)).toMatchObject([
      { formula: "=C2<=$A2" }, { formula: "=C3<='Log'!$B6" }, { formula: "=C4<=$A4" }
    ]);
    const rules = book.conditionalFormats("orders");
    expect(rules.find(r => r.ranges[0]?.startRow === 2)).toMatchObject({
      predicate: { formula: "=C3>'Log'!$B6" }, style: { background: "#FCE8E6" }, stopIfTrue: true
    });
    expect(rules.map(r => book.conditionalPreviewMatches("orders", r.id))).toEqual([{ 0: { 0: true } }, {}, {}]);
    await book.undo("undo-partial");
    expect(book.snapshot().sheets).toEqual(initial.sheets);
  } finally { await book.close(); }
});

it("preserves self checks, constants and strings while moving a common data bar threshold", async () => {
  const range = parseWorkbookRange("orders", "C2:C4");
  const constraint = '=AND(C2>0,C2<=$A$1,"C2"="C2")';
  const book = await openWorkbook({ ...seed, sheets: [
    { id: "orders", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: 100 } },
      { row: 1, column: 2, input: { kind: "value", value: 50 } }
    ], validations: [{ range, definition: { type: "custom", formula: constraint, allowBlank: true, alert: { level: "stop" } } }],
    conditionalFormats: [{ id: "bar", ranges: [range], predicate: { kind: "dataBar",
      minimum: { type: "number", value: 0 }, maximum: { type: "formula", formula: "=A1" },
      color: "#2276A0", axis: "none", gradient: false, showValue: true }, stopIfTrue: false, style: {} }] },
    { id: "archive", name: "Log", cells: [] }
  ] }, { calculation: openUniverWorkbookCalculation });
  try {
    await book.commit(book.prepare({ operationId: "move-input", baseRevision: 0, commands: [
      { name: "moveCells", target: parseWorkbookRange("archive", "D5:F6"), params: { sourceSheetId: "orders", source: "A1:C2" } }
    ] }).id);
    expect(book.dataValidations("orders")).toMatchObject([{ range, definition: {
      formula: constraint.replace("$A$1", "'Log'!$D$5")
    } }]);
    expect(book.conditionalFormats("orders")).toMatchObject([{
      id: "bar", ranges: [range], predicate: { maximum: { formula: "='Log'!D5" } }
    }]);
    expect(book.conditionalThreshold("orders", "bar", "='Log'!D5")).toBe(100);
    const invalid = book.prepare({ operationId: "recheck", baseRevision: book.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("orders", "C2"), params: { value: 140 } }
    ] });
    await expect(book.commit(invalid.id)).rejects.toMatchObject({ code: "validation-blocked" });
  } finally { await book.close(); }
});

it.each([options, amount])("denies a cut when a dependent rule is protected at preview or commit ($startColumn)", async protectedRange => {
  let permit = false;
  const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation,
    authorizeWrite: ranges => permit || ranges.every(r => r.sheetId !== "orders" || r.startColumn !== protectedRange.startColumn) });
  const request = { operationId: "protected-cut", baseRevision: 0, commands: [move] };
  try {
    const before = book.snapshot();
    expect(() => book.prepare(request)).toThrow(expect.objectContaining({ code: "permission-denied" }));
    permit = true;
    const candidate = book.prepare(request);
    permit = false;
    await expect(book.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.snapshot()).toEqual(before);
  } finally { await book.close(); }
});

it("retains destination enforcement and leaves dependent rules unchanged on rejected paste", async () => {
  const book = await openWorkbook({ ...seed, sheets: seed.sheets.map(sheet => sheet.id !== "archive" ? sheet : {
    ...sheet, validations: [{ range: parseWorkbookRange("archive", "F5"), definition: {
      type: "whole", operator: "lessThan", first: 10, alert: { level: "stop" }
    } }]
  }) }, { calculation: openUniverWorkbookCalculation });
  try {
    const before = book.snapshot();
    const candidate = book.prepare({ operationId: "rejected-cut", baseRevision: 0, commands: [move] });
    await expect(book.commit(candidate.id)).rejects.toMatchObject({ code: "validation-blocked" });
    expect(book.snapshot()).toEqual(before);
  } finally { await book.close(); }
});

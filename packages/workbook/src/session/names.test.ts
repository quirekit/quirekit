import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../index";

const base: WorkbookSnapshot = { id: "names", version: 1, name: "税费", revision: 0, sheets: [
  { id: "data", name: "明细", cells: [{ row: 0, column: 0, input: { kind: "value", value: 5 } }] },
  { id: "report", name: "汇总", cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: '=SUM(税率,\'明细\'!税率,"税率")+LET(税率,2,税率)' } }
  ] }
] };
const target = parseWorkbookRange("data", "A1:A2");

it("edits and renames a scoped name with its bound formulas and one undo", async () => {
  const book = await openWorkbook(base);
  try {
    const first = book.prepare({ operationId: "create", baseRevision: 0, commands: [
      { name: "defineWorkbookName", target, params: { id: "global", name: "税率", value: 0.1 } },
      { name: "defineWorkbookName", target, params: { id: "local", name: "税率", scopeSheetId: "data", value: 0.2 } }
    ] });
    await book.commit(first.id);
    expect(book.definedNames().map(({ id, name }) => [id, name])).toEqual([["global", "税率"], ["local", "税率"]]);
    const rename = book.prepare({ operationId: "rename", baseRevision: 1, commands: [
      { name: "defineWorkbookName", target, params: { id: "local", name: "本地税率", scopeSheetId: "data", value: 0.3 } }
    ] });
    await book.commit(rename.id);
    expect(book.readCell({ sheetId: "report", row: 0, column: 0 }).input).toEqual({
      kind: "formula", formula: '=SUM(税率,\'明细\'!本地税率,"税率")+LET(税率,2,税率)'
    });
    await book.undo("undo-name");
    expect(book.definedNames()[1]).toMatchObject({ id: "local", name: "税率", target: { kind: "value", value: 0.2 } });
    expect(book.readCell({ sheetId: "report", row: 0, column: 0 }).input).toEqual(base.sheets[1]!.cells[0]!.input);
  } finally { await book.close(); }
});

it("authorizes workbook metadata and rejects a case-insensitive duplicate in the same scope", async () => {
  let allowed = true;
  const book = await openWorkbook(base, { authorizeWrite: ranges => allowed || ranges.every(range => range.sheetId === "data") });
  const command = { name: "defineWorkbookName", target, params: { id: "amount", name: "Amount" } };
  try {
    await book.commit(book.prepare({ operationId: "create", baseRevision: 0, commands: [command] }).id);
    expect(() => book.prepare({ operationId: "duplicate", baseRevision: 1, commands: [
      { ...command, params: { id: "duplicate", name: "AMOUNT" } }
    ] })).toThrow(expect.objectContaining({ code: "invalid-input" }));
    allowed = false;
    expect(() => book.prepare({ operationId: "limited", baseRevision: 1, commands: [
      { ...command, params: { id: "amount", name: "Updated" } }
    ] })).toThrow(expect.objectContaining({ code: "permission-denied" }));
  } finally { await book.close(); }
});

it("moves named positions with inserted rows and restores a removed range on undo", async () => {
  const book = await openWorkbook({ ...base, sheets: [base.sheets[0]!], definedNames: [
    { id: "rows", name: "明细范围", target: { kind: "range", range: parseWorkbookRange("data", "B2:B4") } }
  ] });
  try {
    await book.commit(book.prepare({ operationId: "insert", baseRevision: 0,
      commands: [{ name: "insertRows", target: parseWorkbookRange("data", "B3"), params: {} }] }).id);
    const relocated = parseWorkbookRange("data", "B2:B5");
    expect(book.definedNames()[0]?.target).toEqual({ kind: "range", range: relocated });
    await book.commit(book.prepare({ operationId: "delete", baseRevision: 1,
      commands: [{ name: "deleteRows", target: relocated, params: {} }] }).id);
    expect(book.definedNames()[0]?.target).toEqual({ kind: "error" });
    await book.undo("restore range");
    expect(book.definedNames()[0]?.target).toEqual({ kind: "range", range: relocated });
  } finally { await book.close(); }
});

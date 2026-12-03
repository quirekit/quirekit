import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { AstTreeBuilder, FormulaDataModel, FormulaDependencyGenerator, FormulaDependencyTreeVirtual, Lexer, LexerNode } from "@univerjs/engine-formula";
import { expect, it, vi } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";
import { shareUniverFilledFormulas } from "./shared";

it("shares a translation only where cell references stay in the worksheet", () => {
  const cells = {
    0: { 0: { f: "=A1048576+1" }, 1: { f: "=A$1048576+1" } },
    1: { 0: { f: "=A1048577+1" }, 1: { f: "=A$1048576+1" } }
  };
  shareUniverFilledFormulas(cells);
  expect(cells[0][0]).toEqual({ f: "=A1048576+1" });
  expect(cells[1][0]).toEqual({ f: "=A1048577+1" });
  expect(cells[1][1]).toMatchObject({ f: null, si: expect.any(String) });
});

it("shares filled scalar formulas and keeps their results, text and references after edits and undo", async () => {
  const seed: WorkbookSnapshot = { version: 1, revision: 0, id: "shared", name: "Report",
    definedNames: [{ id: "factor", name: "ScalingFactor", target: { kind: "value", value: 2 } }],
    sheets: [
    { id: "data", name: "Data", cells: [
      { row: 0, column: 2, input: { kind: "value", value: 2 } },
      { row: 3, column: 3, input: { kind: "value", value: "Has note" } },
      ...Array.from({ length: 6 }, (_, row) => [
        { row, column: 0, input: { kind: "value", value: row + 1 } as const },
        { row, column: 1, input: { kind: "formula", formula: `=A${row + 1}*$C$1` } as const }
      ]).flat()
    ] },
    { id: "summary", name: "Summary", cells: [
      { row: 0, column: 0, input: { kind: "formula", formula: "=SUM(Data!B1:B6)" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=FORMULATEXT(Data!B4)" } },
      { row: 0, column: 2, input: { kind: "formula", formula: "=ISFORMULA(Data!B4)" } },
      { row: 0, column: 3, input: { kind: "formula", formula: "=ScalingFactor+1" } }
    ] }
  ] };
  const lex = vi.spyOn(Lexer.prototype, "treeBuilder");
  const parse = vi.spyOn(AstTreeBuilder.prototype, "parse");
  const text = vi.spyOn(FormulaDataModel.prototype, "getFormulaStringByCell");
  const ranges = vi.spyOn(FormulaDependencyTreeVirtual.prototype, "rangeList", "get");
  const dependencyCompiler = FormulaDependencyGenerator.prototype as unknown as {
    _getTreeNode: FormulaDependencyGenerator["_getTreeNode"];
  };
  const compile = vi.spyOn(dependencyCompiler, "_getTreeNode");
  /** @returns Native compilation positions for the filled expression. */
  const compiledRows = () => new Set(compile.mock.calls.flatMap(([tree]) =>
    tree.formula === "=A1*$C$1" && tree.column === 1 ? [tree.row] : []));
  try {
    const book = await openWorkbook(seed, { calculation: openUniverWorkbookCalculation });
    try {
      const total = { sheetId: "summary", row: 0, column: 0 };
      const follower = { sheetId: "data", row: 3, column: 1 };
      const model = text.mock.contexts[0] as FormulaDataModel;
      const native = model.getFormulaData()[seed.id]?.data;
      expect(native?.[1]?.[1]).toMatchObject({ f: "=A1*$C$1", si: expect.any(String), x: 0, y: 1 });
      expect(compiledRows()).toEqual(new Set([0, 1, 2, 3, 4, 5]));
      const indexedRows = ranges.mock.contexts.flatMap(tree => tree instanceof FormulaDependencyTreeVirtual
        && tree.formula === "=A1*$C$1" && tree.column === 1 ? [tree.row] : []);
      expect(indexedRows).toEqual([1, 2, 3, 4, 5]);
      const programs = lex.mock.calls.flatMap(([formula], index) => formula === "=A1*$C$1" ? [lex.mock.results[index]?.value] : []);
      expect(programs).toHaveLength(1);
      expect(programs[0]).toBeInstanceOf(LexerNode);
      expect(parse.mock.calls.filter(([node]) => node === programs[0])).toHaveLength(1);
      expect(book.readCell({ ...total, column: 3 }).result).toEqual({ status: "value", value: 3 });
      expect(book.readCell(total).result).toEqual({ status: "value", value: 42 });
      expect(book.readCell({ ...total, column: 1 }).result).toEqual({ status: "value", value: "=A4*$C$1" });
      expect(book.readCell({ ...total, column: 2 }).result).toEqual({ status: "value", value: true });
      const trace = await book.traceFormula(parseWorkbookRange("data", "B2"), { direction: "precedents" });
      expect(trace.ranges).toEqual([parseWorkbookRange("data", "C1"), parseWorkbookRange("data", "A2")]);
      const downstream = await book.traceFormula(parseWorkbookRange("data", "A4"), { direction: "dependents" });
      expect(downstream.ranges).toEqual([parseWorkbookRange("data", "B4")]);

      const rule = book.prepare({ operationId: "format-shared-cells", baseRevision: book.revision, commands: [
        { name: "setConditionalFormat", target: parseWorkbookRange("data", "B1:B6"), params: { id: "missing-notes",
          predicate: { kind: "formula", formula: "=ISBLANK($D1)" }, style: { background: "#FCE8E6" } } }
      ] });
      await book.commit(rule.id);
      const matches = book.conditionalPreviewMatches("data", "missing-notes");
      expect(matches?.[2]?.[0]).toBe(true);
      expect(matches?.[3]).toBeUndefined();
      expect(matches?.[4]?.[0]).toBe(true);
      await expect(book.traceFormula(parseWorkbookRange("data", "D4"), { direction: "dependents" })).resolves.toMatchObject({ ranges: [] });

      const source = book.prepare({ operationId: "edit-member-input", baseRevision: book.revision, commands: [
        { name: "setCells", target: parseWorkbookRange("data", "A4"), params: { value: 10 } }
      ] });
      compile.mockClear();
      await book.commit(source.id);
      expect(compiledRows()).toEqual(new Set([0]));
      expect(book.readCell(total).result).toEqual({ status: "value", value: 54 });
      await book.undo("restore-member-input");
      expect(book.readCell(total).result).toEqual({ status: "value", value: 42 });

      const anchor = book.prepare({ operationId: "edit-anchor", baseRevision: book.revision, commands: [
        { name: "setCells", target: parseWorkbookRange("data", "B1"), params: { formula: "=A1*3" } }
      ] });
      await book.commit(anchor.id);
      expect(book.readCell(total).result).toEqual({ status: "value", value: 43 });
      expect(book.readCell({ ...total, column: 1 }).result).toEqual({ status: "value", value: "=A4*$C$1" });

      const member = book.prepare({ operationId: "edit-member", baseRevision: book.revision, commands: [
        { name: "setCells", target: parseWorkbookRange("data", "B4"), params: { value: 20 } }
      ] });
      await book.commit(member.id);
      expect(book.readCell(total).result).toEqual({ status: "value", value: 55 });
      expect(book.readCell({ ...total, column: 1 }).result).toEqual({ status: "error", code: "#N/A" });
      expect(book.readCell({ ...total, column: 2 }).result).toEqual({ status: "value", value: false });
      await book.undo("restore-member");
      await book.undo("restore-anchor");
      expect(book.readCell(total).result).toEqual({ status: "value", value: 42 });
      expect(book.readCell(follower)).toMatchObject({ input: { formula: "=A4*$C$1" }, result: { status: "value", value: 8 } });
      expect(book.readCell({ ...total, column: 1 }).result).toEqual({ status: "value", value: "=A4*$C$1" });

      const rate = book.prepare({ operationId: "edit-fixed-reference", baseRevision: book.revision, commands: [
        { name: "setCells", target: parseWorkbookRange("data", "C1"), params: { value: 3 } }
      ] });
      await book.commit(rate.id);
      expect(book.readCell(total).result).toEqual({ status: "value", value: 63 });
    } finally { await book.close(); }
  } finally { compile.mockRestore(); ranges.mockRestore(); text.mockRestore(); parse.mockRestore(); lex.mockRestore(); }
});

it("binds the shared expression to each worksheet and clears prior errors before reuse", async () => {
  const book = await openWorkbook({
    version: 1, revision: 0, id: "shared-sheets", name: "Divisions",
    sheets: [{ id: "first", name: "First", divisor: 2 }, { id: "second", name: "Second", divisor: 0 }].map(({ id, name, divisor }) => ({
      id, name, cells: [
        { row: 0, column: 0, input: { kind: "value", value: id === "first" ? 6 : 4 } },
        { row: 0, column: 1, input: { kind: "formula", formula: "=A1/$C$1" } },
        { row: 0, column: 2, input: { kind: "value", value: divisor } },
        { row: 1, column: 0, input: { kind: "value", value: id === "first" ? 10 : 8 } },
        { row: 1, column: 1, input: { kind: "formula", formula: "=A2/$C$1" } }
      ]
    }))
  }, { calculation: openUniverWorkbookCalculation });
  const first = { sheetId: "first", row: 1, column: 1 };
  const second = { ...first, sheetId: "second" };
  try {
    expect(book.readCell(first).result).toEqual({ status: "value", value: 5 });
    expect(book.readCell(second).result).toEqual({ status: "error", code: "#DIV/0!" });
    const change = book.prepare({ operationId: "change-divisor", baseRevision: book.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("second", "C1"), params: { value: 4 } }
    ] });
    await book.commit(change.id);
    expect(book.readCell(second).result).toEqual({ status: "value", value: 2 });
    expect(book.readCell(first).result).toEqual({ status: "value", value: 5 });
    await book.undo("reset-divisor");
    expect(book.readCell(second).result).toEqual({ status: "error", code: "#DIV/0!" });
    await book.redo("restore-divisor");
    expect(book.readCell(second).result).toEqual({ status: "value", value: 2 });
  } finally { await book.close(); }
});

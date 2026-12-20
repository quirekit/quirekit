import { openWorkbook, openWorkbookJournal, parseWorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const data: WorkbookSnapshot = { version: 1, revision: 0, name: "Monthly", id: "monthly", sheets: [
  { id: "sales", name: "Sales", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "Net" } },
    { row: 1, column: 0, input: { kind: "formula", formula: "=1/0" } },
    { row: 2, column: 0, input: { kind: "value", value: 100 } },
    { row: 3, column: 0, input: { kind: "value", value: "#N/A" } },
    { row: 0, column: 1, input: { kind: "value", value: "Forecast" } },
    { row: 1, column: 1, input: { kind: "error", code: "#N/A" } }
  ] }
] };
const range = parseWorkbookRange("sales", "A1:B4");
const options = { valueColumns: ["A", "B"], metrics: ["sum", "average", "min", "max", "count"] } as const;
const expected = [
  { status: "error", code: "#DIV/0!" }, { status: "error", code: "#N/A" }
];
const counts = [{ status: "value", value: 1 }, { status: "value", value: 0 }];

/** @param book - Generated or detached summary. @param sheetId - Worksheet owning the local reduction formulas. */
function verify(book: WorkbookSession, sheetId: string): void {
  for (let row = 4; row <= 8; row++) {
    const results = [0, 1].map(column => book.readCell({ sheetId, row, column }).result);
    expect(results).toEqual(row === 8 ? counts : expected);
  }
}

it.each(["links", "values"] as const)("preserves source errors in %s summaries, detached results and undo", async contents => {
  const action = { kind: "createSummaryReport", options: { ...options, contents } } as const;
  const book = await openWorkbook(data, { calculation: openUniverWorkbookCalculation });
  try {
    const preview = book.previewTableAssembly(range, action);
    expect(preview.errorValues).toBe(0);
    const metrics = preview.outputs[0]!.summary!;
    expect(metrics).toHaveLength(5);
    for (const [i, metric] of metrics.entries()) expect(metric.cells.map(cell => cell.value)).toEqual(i === 4 ? counts : expected);

    // The detached file has local SUM and AVERAGE formulas. Drop its caches to check a real recalculation.
    const [copy] = book.tableAssemblyCopies(range, action);
    expect(copy!.sheets[0]!.cells).toEqual(expect.arrayContaining([
      { row: 1, column: 0, input: { kind: "error", code: "#DIV/0!" } },
      { row: 1, column: 1, input: { kind: "error", code: "#N/A" } },
      { row: 3, column: 0, input: { kind: "value", value: "#N/A" } }
    ]));
    const detached = await openWorkbook({ ...copy!, formulaResults: undefined }, { calculation: openUniverWorkbookCalculation });
    try { verify(detached, detached.worksheets()[0]!.id); }
    finally { await detached.close(); }

    const change = book.prepare({ operationId: "create", baseRevision: 0, commands: [
      { name: action.kind, target: range, params: action.options }
    ] });
    await book.commit(change.id);
    const reportId = book.worksheets()[1]!.id;
    verify(book, reportId);
    await book.commit(book.prepare({ operationId: "correct", baseRevision: book.revision, commands: [
      { name: "setCells", target: parseWorkbookRange("sales", "A2"), params: { value: 50 } }
    ] }).id);
    expect(book.readCell({ sheetId: reportId, row: 5, column: 0 }).result)
      .toEqual(contents === "links" ? { status: "value", value: 75 } : expected[0]);
    await book.undo("restore");
    verify(book, reportId);
    await book.undo("remove");
    expect(book.worksheets()).toHaveLength(1);
    expect(book.readCell({ sheetId: "sales", row: 1, column: 0 }).result).toEqual(expected[0]);
  } finally { await book.close(); }
});

it("keeps the first error in AVERAGE without changing scalar failures, empty ranges or numeric averages", async () => {
  const formulas = [
    "=AVERAGE(A2:B4)", "=AVERAGE(B2:B4,A2:A4)", '=AVERAGE("bad",A2:A4)', '=AVERAGE("2",A2:A4)',
    "=AVERAGE(A4:B4)", "=AVERAGE(A3:B4,50)"
  ];
  const source = data.sheets[0]!;
  const book = await openWorkbook({ ...data, sheets: [{ ...source, cells: [
    ...source.cells, ...formulas.map((formula, row) => ({ row, column: 2, input: { kind: "formula", formula } as const }))
  ] }] }, { calculation: openUniverWorkbookCalculation });
  try {
    expect(formulas.map((_, row) => book.readCell({ sheetId: source.id, row, column: 2 }).result)).toEqual([
      expected[0], expected[1], { status: "error", code: "#VALUE!" }, expected[0], expected[0], { status: "value", value: 75 }
    ]);
  } finally { await book.close(); }
});

it("counts only errors requiring a text fallback when a read-only user downloads a value copy", async () => {
  const source = data.sheets[0]!;
  const book = await openWorkbook({ ...data, sheets: [{ ...source, cells: [
    ...source.cells, { row: 2, column: 1, input: { kind: "formula", formula: "=SEQUENCE(2)" } },
    { row: 3, column: 1, input: { kind: "value", value: 1 } }
  ] }] }, { calculation: openUniverWorkbookCalculation, isEditable: () => false });
  const action = { kind: "createSummaryReport", options: { ...options, contents: "values" } } as const;
  try {
    expect(book.previewTableAssembly(range, action).errorValues).toBe(1);
    const [copy] = book.tableAssemblyCopies(range, action);
    expect(copy!.sheets[0]!.cells).toEqual(expect.arrayContaining([
      { row: 1, column: 1, input: { kind: "error", code: "#N/A" } },
      { row: 2, column: 1, input: { kind: "value", value: "#SPILL!" } }
    ]));
    expect(() => book.prepare({ operationId: "blocked", baseRevision: 0, commands: [
      { name: action.kind, target: range, params: action.options }
    ] })).toThrow(/write permission/iu);
    expect(book.revision).toBe(0);
  } finally { await book.close(); }
});

it("does not publish stale manual results as fresh summary values or block a literal-only selection", async () => {
  const journal = await openWorkbookJournal({ ...data, sheets: [{ id: "sales", name: "Sales", cells: [
    { row: 0, column: 0, input: { kind: "value", value: 10 } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=A1*2" } },
    { row: 0, column: 2, input: { kind: "formula", formula: "=SEQUENCE(2,1,A1)" } }
  ] }] }, { calculation: openUniverWorkbookCalculation });
  const book = journal.session;
  const action = { kind: "createSummaryReport", options: { headers: 0, contents: "values" } } as const;
  const stale = { code: "calculation-unavailable" };
  const target = parseWorkbookRange("sales", "B1");
  const literal = parseWorkbookRange("sales", "A1");
  const edit = { name: "setCells", target: literal, params: { value: 25 } };
  const command = { name: action.kind, target, params: action.options };
  try {
    await book.commit(book.prepare({ operationId: "manual", baseRevision: 0, commands: [
      { name: "setWorkbookCalculationMode", target: "workbook", params: { mode: "manual" } }
    ] }).id);
    await book.commit(book.prepare({ operationId: "edit", baseRevision: book.revision, commands: [edit] }).id);
    expect(book.calculationPending()).toBe(true);
    expect(book.readCell({ sheetId: "sales", row: 0, column: 1 }).result).toEqual({ status: "value", value: 20 });
    for (const area of [target, parseWorkbookRange("sales", "C2")]) {
      expect(() => book.previewTableAssembly(area, action)).toThrowError(expect.objectContaining(stale));
      await expect(book.evaluateTableAssembly(area, action)).rejects.toMatchObject(stale);
      expect(() => book.tableAssemblyCopies(area, action)).toThrowError(expect.objectContaining(stale));
      expect(() => book.prepare({ operationId: "stale", baseRevision: book.revision, commands: [{ ...command, target: area }] }))
        .toThrowError(expect.objectContaining(stale));
    }
    expect(book.previewTableAssembly(literal, action).outputs[0]!.summary![0]!.cells[0]!.value).toEqual({ status: "value", value: 25 });
    expect(book.worksheets()).toHaveLength(1);
    await book.commit(book.prepare({ operationId: "calculate", baseRevision: book.revision, commands: [
      { name: "recalculate", target: "workbook", params: {} }
    ] }).id);
    const [report] = book.tableAssemblyCopies(target, action);
    expect(report!.formulaResults![0]!.result).toEqual({ status: "value", value: 50 });
    const stage = journal.beginStagedEdit({ operationId: "staged", baseRevision: book.revision });
    await stage.append([{ ...edit, params: { value: 30 } }]);
    await expect(stage.append([command])).rejects.toMatchObject(stale);
  } finally { await book.close(); }
});

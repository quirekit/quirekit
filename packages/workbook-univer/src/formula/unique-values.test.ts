import { openWorkbookJournal, parseWorkbookRange, type WorkbookJournalEntry, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { openUniverWorkbookCalculation } from "../calculation";

const snapshot: WorkbookSnapshot = {
  version: 1, id: "distinct-book", name: "Distinct", revision: 0, dateSystem: "1904", sheets: [{
    id: "data", name: "Source", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "alpha" } },
      { row: 0, column: 1, input: { kind: "value", value: 0.5 } },
      { row: 1, column: 0, input: { kind: "value", value: "ALPHA" } },
      { row: 1, column: 1, input: { kind: "formula", formula: '="50.00%"' } },
      { row: 2, column: 0, input: { kind: "value", value: " alpha " } },
      { row: 2, column: 1, input: { kind: "formula", formula: "=0.5" } },
      { row: 3, column: 0, input: { kind: "value", value: true } },
      { row: 3, column: 1, input: { kind: "formula", formula: '="TRUE"' } },
      { row: 4, column: 0, input: { kind: "formula", formula: '="0012"' } },
      { row: 4, column: 1, input: { kind: "formula", formula: '=""' } },
      { row: 5, column: 0, input: { kind: "formula", formula: "=1/0" } },
      { row: 5, column: 1, input: { kind: "value", value: 1 } },
      { row: 6, column: 0, input: { kind: "value", value: "alpha" } },
      { row: 7, column: 0, input: { kind: "formula", formula: "=SEQUENCE(1,2,0)" } }
    ],
    formats: [
      { row: 0, column: 1, format: { numberFormat: "0.00%" } },
      { row: 5, column: 1, format: { numberFormat: "yyyy-mm-dd" } }
    ]
  }, { id: "existing", name: "唯一值", cells: [] }]
};

it("extracts displayed values in row order as text, with replica-safe writes and undo", async () => {
  const log: WorkbookJournalEntry[] = [];
  let canWrite = false;
  const authority = await openWorkbookJournal(snapshot, {
    calculation: openUniverWorkbookCalculation,
    persist(entry) { log.push(entry); },
    authorizeWrite: () => canWrite
  });
  const replica = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  const book = authority.session;
  try {
    const target = parseWorkbookRange("data", "A1:B8");
    const action = { kind: "extractUniqueValues", options: { name: "唯一值", label: "唯一值" } } as const;
    const expected = ["唯一值", "alpha", "50.00%", "ALPHA", " alpha ", "0.5", "TRUE", "0012", "#DIV/0!", "1904-01-02", "0", "1"];
    const preview = book.previewTableAssembly(target, action);
    expect(preview).toMatchObject({ dataRows: expected.length - 1, errorValues: 1, outputs: [{ name: "唯一值 (2)", rows: expected.length,
      sample: expected.slice(0, 5).map(value => [{ status: "value", value }]) }] });
    const commands = [{ name: action.kind, target, params: action.options }];
    expect(() => book.prepare({ operationId: "denied-prepare", baseRevision: 0, commands })).toThrow(
      expect.objectContaining({ code: "permission-denied" })
    );
    canWrite = true;
    const denied = book.prepare({ operationId: "denied-extract", baseRevision: 0, commands });
    canWrite = false;
    await expect(book.commit(denied.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(0);

    canWrite = true;
    const candidate = book.prepare({ operationId: "extract", baseRevision: 0, commands });
    await book.commit(candidate.id);
    await replica.replay(log[0]!);
    const result = book.snapshot();
    expect(replica.session.snapshot()).toEqual(result);
    expect(result.sheets.map(sheet => sheet.name)).toEqual(["Source", "唯一值 (2)", "唯一值"]);
    expect(result.sheets[1]!.cells.map(cell => cell.input)).toEqual(expected.map(value => ({ kind: "value", value })));
    expect(result.sheets[0]!.cells).toEqual(snapshot.sheets[0]!.cells);
    await book.undo("undo-extraction");
    await replica.replay(log[1]!);
    expect(replica.session.snapshot()).toEqual(book.snapshot());
    expect(book.worksheets().map(sheet => sheet.id)).toEqual(["data", "existing"]);
  } finally {
    await book.close();
    await replica.session.close();
  }
});

it("uses staged formula results and staged formats for the same extraction", async () => {
  const { session: book, beginStagedEdit } = await openWorkbookJournal(snapshot, { calculation: openUniverWorkbookCalculation });
  try {
    const target = parseWorkbookRange("data", "D1:D2");
    const stage = beginStagedEdit({ operationId: "extract-staged", baseRevision: 0 });
    await stage.append([
      { name: "setCells", target: parseWorkbookRange("data", "D1"), params: { formula: "=SEQUENCE(2,1,0.25,0.5)" } },
      { name: "setCellFormat", target, params: { numberFormat: "0%" } },
      { name: "extractUniqueValues", target, params: { name: "Review" } }
    ]);
    const { candidate } = stage.prepare();
    expect(book.worksheets()).toHaveLength(2);
    await book.commit(candidate.id);
    expect(book.snapshot().sheets.find(({ name }) => name === "Review")?.cells.slice(1).map(cell => cell.input)).toEqual([
      { kind: "value", value: "25%" }, { kind: "value", value: "75%" }
    ]);
  } finally { await book.close(); }
});

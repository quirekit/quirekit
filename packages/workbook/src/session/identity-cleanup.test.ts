import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookDateSerial, type WorkbookDataCleanupAction, type WorkbookRange, type WorkbookSession, type WorkbookSnapshot } from "../index";

const sheetId = "records";
const rows = [
  [13800000000, "11010519491231002X", "existing"],
  ["+86 138 0000 0000", "110105200002290013", null],
  ["10600000000", "110105202302290014", null],
  [" 13800000000 ", "110105194912310021", null],
  [null, "110103194912310027", null],
  [true, "999999200002290027", null],
  [null, "110105209902280022", null],
  [null, null, "outside"]
] as const;
const snapshot: WorkbookSnapshot = { id: "number-tools", name: "Records", version: 1, revision: 0, dateSystem: "1904",
  sheets: [{ id: sheetId, name: "Records", cells: rows.flatMap((cells, row) => cells.flatMap((value, column) =>
    value === null ? [] : [{ row, column, input: { kind: "value" as const, value } }])),
  formats: [{ row: 2, column: 0, format: { bold: true, background: "#ffe291" } }]
  }]
};

/** @param book - Open workbook. @param target - Exact source selection. @param action - Reviewed command. @returns The detached candidate. */
function prepare(book: WorkbookSession, target: WorkbookRange, action: WorkbookDataCleanupAction) {
  return book.prepare({ operationId: action.kind + "-" + book.revision, baseRevision: book.revision,
    commands: [{ name: action.kind, target, params: action.options }] });
}

it("marks only nonempty invalid phone and citizen ID cells with ordinary fills", async () => {
  const book = await openWorkbook(snapshot);
  try {
    const area = parseWorkbookRange(sheetId, "A1:A8");
    const action = { kind: "highlightInvalidMobileNumbers", options: {} } as const;
    const preview = book.previewDataCleanup(area, action);
    if (preview.kind !== action.kind) throw new Error("Expected a mobile number audit.");
    expect(preview).toMatchObject({ invalidCells: 3, changedCells: 3, sample: [{ row: 2 }, { row: 3 }, { row: 5 }] });
    const candidate = prepare(book, area, action);
    await book.commit(candidate.id);
    expect(book.snapshot().sheets[0]?.cells).toEqual(snapshot.sheets[0]?.cells);
    const changed = { sheetId, row: 2, column: 0 };
    expect(book.readFormat(changed)).toMatchObject({ bold: true, background: preview.background });
    expect(book.readCell(changed).input).toEqual({ kind: "value", value: "10600000000" });
    expect(book.previewDataCleanup(area, action)).toMatchObject({ invalidCells: 3, changedCells: 0 });
    await book.undo("restore-marking");
    expect(book.readFormat(changed)).toMatchObject({ bold: true, background: "#ffe291" });
    expect(book.previewDataCleanup(parseWorkbookRange(sheetId, "B1:B4"), { kind: "highlightInvalidCitizenIds", options: {} }))
      .toMatchObject({ invalidCells: 2, changedCells: 2, sample: [{ row: 2 }, { row: 3 }] });
  } finally { await book.close(); }
});

it.each(["merge", "spill"] as const)("rejects an insertion that would write into a %s spanning the source and result columns", async footprint => {
  const source = { sheetId, row: 0, column: 1 };
  const range = parseWorkbookRange(sheetId, "B1:C1");
  const identity = { status: "value", value: "11010519491231002X" } as const;
  const seed: WorkbookSnapshot = footprint === "merge"
    ? { ...snapshot, sheets: [{ id: sheetId, name: "Records", merges: [range], cells: [{ ...source, input: { kind: "value", value: identity.value } }] }] }
    : { ...snapshot, sheets: [{ id: sheetId, name: "Records", cells: [{ ...source, input: { kind: "formula", formula: '=TEXTSPLIT("11010519491231002X;sample",";")' } }] }],
      formulaResults: [{ ...source, result: identity, spill: { range, values: [{ status: "value", value: "sample" }] } }] };
  const book = await openWorkbook(seed);
  try {
    expect(book.readCell(source).result).toEqual(identity);
    const target = parseWorkbookRange(sheetId, "B1");
    const action = { kind: "extractCitizenIdInfo", options: { field: "sex" } } as const;
    const blocked = { code: "command-unavailable", message: footprint === "merge" ? expect.stringContaining("merged cell") : expect.stringContaining("dynamic array") };
    expect(() => book.previewDataCleanup(target, action)).toThrow(expect.objectContaining(blocked));
    expect(() => prepare(book, target, action)).toThrow(expect.objectContaining(blocked));
    expect(book.revision).toBe(0);
  } finally { await book.close(); }
});

it.each([
  [{ field: "age", asOf: "2026-12-02" }, [76, 26, null, null, 76, 26, null]],
  [{ field: "sex" }, ["女", "男", null, null, "女", "女", "女"]],
  [{ field: "birthDate" }, [
    workbookDateSerial(1949, 12, 31, "1904"), workbookDateSerial(2000, 2, 29, "1904"), null, null,
    workbookDateSerial(1949, 12, 31, "1904"), workbookDateSerial(2000, 2, 29, "1904"), workbookDateSerial(2099, 2, 28, "1904")
  ]],
  [{ field: "division" }, ["北京市朝阳区", "北京市朝阳区", null, null, "北京市崇文区", "999999", "北京市朝阳区"]]
] as const)("extracts %o only from valid numbers and inserts one reversible whole column", async (options, expected) => {
  let allowColumn = true;
  const book = await openWorkbook(snapshot, { authorizeWrite: scopes => allowColumn || scopes.every(range => range.endColumn < 2) });
  try {
    const range = parseWorkbookRange(sheetId, "B1:B7");
    const action = { kind: "extractCitizenIdInfo", options } as const;
    const preview = book.previewDataCleanup(range, action);
    expect(preview).toMatchObject({ field: options.field, changedCells: expected.filter(value => value !== null).length, invalidCells: 2,
      output: parseWorkbookRange(sheetId, "C1:C7") });
    const candidate = prepare(book, range, action);
    allowColumn = false;
    await expect(book.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(0);
    allowColumn = true;
    const receipt = await book.commit(prepare(book, range, action).id);
    expect(receipt.axisSplices).toContainEqual(expect.objectContaining({ axis: "column", kind: "insert", index: 2, count: 1 }));
    expect(expected.map((_, row) => book.readCell({ sheetId, row, column: 2 }).result)).toEqual(expected.map(value => ({ status: "value", value })));
    expect(book.readCell({ sheetId, row: 7, column: 3 }).input).toEqual({ kind: "value", value: "outside" });
    if (options.field === "birthDate") {
      expect(book.readFormat({ sheetId, row: 0, column: 2 }).numberFormat).toBe("yyyy-mm-dd");
    }
    await book.undo("restore-extraction");
    expect(book.snapshot().sheets[0]?.cells).toEqual(snapshot.sheets[0]?.cells);
  } finally { await book.close(); }
});

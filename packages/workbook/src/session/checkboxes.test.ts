import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSnapshot } from "../index";

const initial: WorkbookSnapshot = {
  version: 1, id: "projects", name: "Projects", revision: 0,
  sheets: [{ id: "tasks", name: "Tasks", cells: [
    { row: 0, column: 1, input: { kind: "value", value: "关闭" } },
    { row: 2, column: 1, input: { kind: "formula", formula: "=TRUE()" } },
    { row: 3, column: 1, input: { kind: "value", value: "待复核" } }
  ] }]
};

/** @param name - Command under test. @param a1 - Target coordinates. @param params - Command-specific arguments.
 * @returns An operation in the test worksheet. */
function command(name: string, a1: string, params: unknown = {}): WorkbookCommandCall {
  return { name, target: parseWorkbookRange("tasks", a1), params };
}

it("publishes a sparse column, toggles booleans, and restores each edit independently", async () => {
  const book = await openWorkbook(initial);
  try {
    const coverage = parseWorkbookRange("tasks", "B2:B1048576");
    const candidate = book.prepare({ operationId: "checkbox-column", baseRevision: 0,
      commands: [command("setCellCheckboxes", "B2:B1048576", { enabled: true })] });
    expect(candidate).toMatchObject({ changedCells: 0, checkboxChanges: [{ before: [], after: [coverage] }] });
    expect(await book.commit(candidate.id)).toMatchObject({ revision: 1, changedCells: 0 });
    expect(book.snapshot().sheets[0]).toMatchObject({ cells: initial.sheets[0]!.cells, checkboxes: [coverage] });

    const toggle = book.prepare({ operationId: "toggle", baseRevision: 1, commands: [command("toggleCellCheckboxes", "B1:B5")] });
    expect(await book.commit(toggle.id)).toMatchObject({ changedCells: 2, revision: 2 });
    expect(book.readCell({ sheetId: "tasks", row: 4, column: 1 }).input).toEqual({ kind: "value", value: true });
    expect(book.readCell({ sheetId: "tasks", row: 2, column: 1 }).input).toEqual({ kind: "formula", formula: "=TRUE()" });
    expect(book.readCell({ sheetId: "tasks", row: 3, column: 1 }).input).toEqual({ kind: "value", value: "待复核" });
    await book.undo("undo-toggle");
    expect(book.readCell({ sheetId: "tasks", row: 4, column: 1 }).input).toBeNull();
    expect(book.checkboxRanges("tasks")).toEqual([coverage]);
    await book.undo("undo-column");
    expect(book.checkboxRanges("tasks")).toEqual([]);
    await book.redo("redo-column");
    expect(book.checkboxRanges("tasks")).toEqual([coverage]);
  } finally { await book.close(); }
});

it("initializes bounded blanks, splits removals, and rejects unauthorized or oversized writes", async () => {
  let writable = true;
  const book = await openWorkbook(initial, { authorizeWrite: () => writable });
  try {
    const insert = book.prepare({ operationId: "checkbox-block", baseRevision: 0,
      commands: [command("setCellCheckboxes", "D2:E3", { enabled: true, initializeBlank: true })] });
    writable = false;
    await expect(book.commit(insert.id)).rejects.toMatchObject({ code: "permission-denied" });
    writable = true;
    expect(await book.commit(insert.id)).toMatchObject({ revision: 1, changedCells: 4 });
    expect(book.readCell({ sheetId: "tasks", row: 1, column: 3 }).input).toEqual({ kind: "value", value: false });
    const clear = book.prepare({ operationId: "clear-checkbox", baseRevision: 1,
      commands: [command("setCellCheckboxes", "D2", { enabled: false })] });
    expect(await book.commit(clear.id)).toMatchObject({ revision: 2, changedCells: 0 });
    expect(book.checkboxRanges("tasks", parseWorkbookRange("tasks", "D2"))).toHaveLength(0);
    expect(book.readCell({ sheetId: "tasks", row: 1, column: 3 }).input).toEqual({ kind: "value", value: false });
    expect(() => book.prepare({ operationId: "unsafe-init", baseRevision: 2,
      commands: [command("setCellCheckboxes", "C1:C1048576", { enabled: true, initializeBlank: true })] })).toThrow();
  } finally { await book.close(); }
});

it("initializes hidden and visible rows through the last authored row of the draft and undoes the values with the rule", async () => {
  const snapshot: WorkbookSnapshot = { ...initial, sheets: [{ ...initial.sheets[0]!,
    cells: [...initial.sheets[0]!.cells, { row: 5, column: 0, input: { kind: "value", value: "筛掉的记录" } }],
    formats: [{ row: 99, column: 1, format: { bold: true } }],
    dimensions: { rows: [{ first: 1, last: 1, hidden: true }], columns: [] },
    autoFilter: { range: parseWorkbookRange("tasks", "A1:A6"),
      columns: [{ column: 0, rule: { kind: "values", values: [], blanks: true } }], hiddenRows: [5] }
  }] };
  const book = await openWorkbook(snapshot);
  try {
    const coverage = parseWorkbookRange("tasks", "B2:B1048576");
    const candidate = book.prepare({ operationId: "checkbox-used-rows", baseRevision: 0, commands: [
      command("setCells", "A7", { value: 0 }),
      command("setCellCheckboxes", "B2:B1048576", { enabled: true, initializeBlank: "usedRows" })
    ] });
    expect(candidate).toMatchObject({ changedCells: 5, checkboxChanges: [{ before: [], after: [coverage] }] });
    await book.commit(candidate.id);
    const initialInputs = book.snapshot().sheets[0]!.cells.filter(({ column }) => column === 1);
    expect(initialInputs).toEqual([
      snapshot.sheets[0]!.cells[0],
      { row: 1, column: 1, input: { kind: "value", value: false } },
      ...initial.sheets[0]!.cells.slice(1),
      ...[4, 5, 6].map(row => ({ row, column: 1, input: { kind: "value", value: false } }))
    ]);
    expect(book.checkboxRanges("tasks")).toEqual([coverage]);
    await book.undo("undo-used-rows");
    expect(book.snapshot().sheets[0]!.cells).toEqual(snapshot.sheets[0]!.cells);
    expect(book.checkboxRanges("tasks")).toEqual([]);
    await book.redo("redo-used-rows");
    expect(book.snapshot().sheets[0]!.cells.filter(({ column }) => column === 1)).toEqual(initialInputs);
  } finally { await book.close(); }
});

it("rejects a default checkbox fill beyond the transaction limit without applying the column rule", async () => {
  const sheet = initial.sheets[0]!;
  const book = await openWorkbook({ ...initial, sheets: [{ ...sheet,
    cells: [...sheet.cells, { row: 1048575, column: 0, input: { kind: "value", value: "Last record" } }]
  }] });
  try {
    expect(() => book.prepare({ operationId: "oversized-checkbox-column", baseRevision: 0,
      commands: [command("setCellCheckboxes", "B2:B1048576", { enabled: true, initializeBlank: "usedRows" })]
    })).toThrow(expect.objectContaining({ code: "resource-limit" }));
    expect(book.checkboxRanges("tasks")).toEqual([]);
    expect(book.readCell({ sheetId: "tasks", row: 1, column: 1 }).input).toBeNull();
  } finally { await book.close(); }
});

it("skips hidden and merged cells and keeps a column type through row edits and worksheet copying", async () => {
  const book = await openWorkbook({ ...initial, sheets: [{ ...initial.sheets[0]!,
    cells: initial.sheets[0]!.cells.filter(({ input }) => input.kind !== "formula"),
    checkboxes: [parseWorkbookRange("tasks", "B2:D1048576")],
    merges: [parseWorkbookRange("tasks", "C2:D2")],
    dimensions: { rows: [{ first: 4, last: 4, hidden: true }], columns: [{ first: 3, last: 3, hidden: true }] }
  }] });
  try {
    const toggle = book.prepare({ operationId: "toggle-visible", baseRevision: 0, commands: [command("toggleCellCheckboxes", "B2:D5")] });
    expect(await book.commit(toggle.id)).toMatchObject({ changedCells: 4 });
    expect(book.readCell({ sheetId: "tasks", row: 1, column: 2 }).input).toBeNull();
    expect(book.readCell({ sheetId: "tasks", row: 4, column: 1 }).input).toBeNull();
    expect(book.readCell({ sheetId: "tasks", row: 2, column: 3 }).input).toBeNull();

    const insert = book.prepare({ operationId: "insert-above", baseRevision: 1, commands: [command("insertRows", "A2", { position: "before" })] });
    await book.commit(insert.id);
    expect(book.checkboxRanges("tasks")).toEqual([parseWorkbookRange("tasks", "B3:D1048576")]);
    const copy = book.prepare({ operationId: "copy-sheet", baseRevision: 2, commands: [command("duplicateWorksheet", "A1", { name: "Copy" })] });
    await book.commit(copy.id);
    const id = book.worksheets().find(sheet => sheet.name === "Copy")!.id;
    expect(book.checkboxRanges(id)).toEqual([parseWorkbookRange(id, "B3:D1048576")]);
    await book.undo("undo-copy");
    await book.undo("undo-row");
    expect(book.checkboxRanges("tasks")).toEqual([parseWorkbookRange("tasks", "B2:D1048576")]);
  } finally { await book.close(); }
});

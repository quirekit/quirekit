import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot, type WorkbookValue } from "../index";

const seed: WorkbookSnapshot = {
  id: "report", name: "Report", version: 1, revision: 0, sheets: [{ id: "sheet", name: "Sheet", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "001" } },
    { row: 1, column: 0, input: { kind: "value", value: 2 } }
  ] }]
};

const target = (a1: string) => parseWorkbookRange("sheet", a1);
const rule = (a1: string, definition: unknown): WorkbookCommandCall => ({ name: "setDataValidation", target: target(a1), params: definition });
const set = (a1: string, value: WorkbookValue | null): WorkbookCommandCall => ({
  name: "setCells", target: target(a1), params: { cells: [[value === null ? null : { kind: "value", value }]] }
});
let nextId = 0;
const prepare = (session: WorkbookSession, ...commands: WorkbookCommandCall[]) => session.prepare({
  operationId: "test-" + ++nextId, baseRevision: session.revision, commands
});

it("moves the covered portion of rules with cells and keeps validation on newly authored inputs in the same batch", async () => {
  const session = await openWorkbook(seed);
  try {
    await session.commit(prepare(session,
      rule("A2:B4", { type: "whole", operator: "between", first: 1, second: 2, allowBlank: true, alert: { level: "stop" } }),
      { name: "setCellCheckboxes", target: target("A2:B4"), params: { enabled: true } }
    ).id);
    const inserted = { name: "insertCells", target: target("A3"), params: { direction: "down" } };
    const invalid = prepare(session, set("A3", 8), inserted);
    await expect(session.commit(invalid.id)).rejects.toMatchObject({ code: "validation-blocked", issues: [{ address: { row: 3, column: 0 } }] });
    await session.commit(prepare(session, inserted).id);
    expect(session.validationAt({ sheetId: "sheet", row: 2, column: 0 })).toBeNull();
    expect(session.validationAt({ sheetId: "sheet", row: 2, column: 1 })?.rule.definition.type).toBe("whole");
    expect(session.validationAt({ sheetId: "sheet", row: 4, column: 0 })?.rule.definition.type).toBe("whole");
    expect(session.checkboxRanges("sheet", target("A3"))).toEqual([]);
    expect(session.checkboxRanges("sheet", target("A5"))).toHaveLength(1);
    await session.undo("restore-coverage");
    expect(session.dataValidations("sheet").map(rule => rule.range)).toEqual([target("A2:B4")]);
    expect(session.checkboxRanges("sheet")).toEqual([target("A2:B4")]);
  } finally { await session.close(); }
});

it("evaluates the final sparse edit against range values and blocks the whole candidate", async () => {
  const session = await openWorkbook(seed);
  try {
    const list = rule("C1:C500000", { type: "list", source: { kind: "range", a1: "A1:A2" }, alert: { level: "stop" } });
    await session.commit(prepare(session, list, set("A2", 4), set("C2", 4)).id);
    const address = { sheetId: "sheet", row: 1, column: 2 };
    expect(session.validationAt(address)?.options).toEqual(["001", 4]);
    const bad = prepare(session, set("B1", 42), set("C2", 1));
    await expect(session.commit(bad.id)).rejects.toMatchObject({ code: "validation-blocked" });
    expect(session.revision).toBe(1);
    expect(session.readCell({ sheetId: "sheet", row: 0, column: 1 }).input).toBeNull();
    expect(session.readCell(address).input).toMatchObject({ value: 4 });
    const empty = prepare(session, set("C2", null));
    await expect(session.commit(empty.id)).rejects.toMatchObject({ code: "validation-blocked" });
  } finally { await session.close(); }
});

it("resolves mixed list references for each cell and rebases the remaining rule after a partial clear", async () => {
  const book = await openWorkbook(seed);
  /** @param row - Target row index. @param column - Target column index. @returns The resolved list for the target. */
  const options = (row: number, column = 2) => book.validationAt({ sheetId: "sheet", row, column })?.options;
  try {
    const definition = { type: "list", source: { kind: "range", a1: "$A1:$B1", relative: true }, alert: { level: "stop" } };
    await book.commit(prepare(book, rule("C1:D2", definition), set("B1", "First"), set("B2", 9),
      set("C1", "001"), set("D1", "First"), set("C2", 9)).id);
    expect(options(0)).toEqual(["001", "First"]);
    expect(options(1)).toEqual([2, 9]);
    expect(options(0, 3)).toEqual(options(0));
    expect(options(1, 3)).toEqual(options(1));
    const invalid = prepare(book, set("D1", "001"), set("D2", "First"));
    await expect(book.commit(invalid.id)).rejects.toMatchObject({ code: "validation-blocked", issues: [{ address: { row: 1, column: 3 } }] });
    expect(book.revision).toBe(1);
    expect(book.readCell({ sheetId: "sheet", row: 0, column: 3 }).input).toMatchObject({ value: "First" });

    await book.commit(prepare(book, { name: "clearDataValidation", target: target("C1:D1"), params: {} }).id);
    expect(book.dataValidations("sheet")).toEqual([{ range: target("C2:D2"), definition: { ...definition, source: { ...definition.source, a1: "$A2:$B2" } } }]);
    expect(options(1)).toEqual([2, 9]);
    await book.undo("restore-relative-list");
    expect(options(0)).toEqual(["001", "First"]);
  } finally { await book.close(); }
});

it("moves and copies relative list rows through structural edits without a formula host", async () => {
  const book = await openWorkbook(seed);
  /** @param row - Target row index. @returns The resolved list in column C. */
  const options = (row: number) => book.validationAt({ sheetId: "sheet", row, column: 2 })?.options;
  try {
    await book.commit(prepare(book, rule("C1:C2", { type: "list", source: { kind: "range", a1: "$A1", relative: true } })).id);
    await book.commit(prepare(book, { name: "insertRows", target: target("A1"), params: { position: "before" } }).id);
    expect(options(0)).toBeUndefined();
    expect(options(1)).toEqual(["001"]);
    expect(options(2)).toEqual([2]);
    expect(book.dataValidations("sheet")).toMatchObject([{ range: target("C2:C3"), definition: { source: { a1: "$A2", relative: true } } }]);
    await book.commit(prepare(book, { name: "insertCopiedRows", target: target("A2"), params: { source: { sheetId: "sheet", range: "3:3" } } }).id);
    expect([options(1), options(2), options(3)]).toEqual([[2], ["001"], [2]]);
    await book.undo("undo-copied-list-row");
    expect([options(1), options(2), options(3)]).toEqual([["001"], [2], undefined]);
  } finally { await book.close(); }
});

it("replaces all rules with matching settings in one edit, subject to the permissions of every area", async () => {
  let protectSecond = true;
  const first = target("C1:C2"), second = target("E5:E6"), different = target("C9");
  const definition = { type: "list" as const, source: { kind: "range" as const, a1: "$A1", relative: true as const } };
  const book = await openWorkbook({ ...seed, sheets: [{ ...seed.sheets[0]!, validations: [
    { range: first, definition },
    { range: second, definition: { ...definition, source: { ...definition.source, a1: "$A5" } } },
    { range: different, definition: { ...definition, source: { ...definition.source, a1: "$A9" }, alert: { level: "stop" } } }
  ] }] }, { authorizeWrite: ranges => !protectSecond || ranges.every(range => range.startRow > 5 || range.endRow < 4 || range.startColumn > 4 || range.endColumn < 4) });
  try {
    const before = book.dataValidations("sheet");
    /** @param a1 - Authored relative list source. @returns A grouped edit anchored at C2. */
    const from = (a1: string) => rule("C2", { ...definition, source: { ...definition.source, a1 }, applyToMatching: true });
    expect(() => prepare(book, from("$B2"))).toThrow(expect.objectContaining({ code: "permission-denied" }));
    expect(book.dataValidations("sheet")).toEqual(before);
    protectSecond = false;
    expect(() => prepare(book, from("$B1"))).toThrow(expect.objectContaining({ code: "invalid-input" }));
    const update = prepare(book, from("$B2"));
    expect(update.validationChanges?.[0]?.after).toMatchObject([
      { range: first, definition: { source: { a1: "$B1", relative: true } } },
      { range: second, definition: { source: { a1: "$B5", relative: true } } },
      before[2]
    ]);
    protectSecond = true;
    await expect(book.commit(update.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(0);
    protectSecond = false;
    await book.commit(prepare(book, from("$B2")).id);
    await book.undo("undo-matching-validation-edit");
    expect(book.dataValidations("sheet")).toEqual(before);
    await book.commit(prepare(book, { name: "clearDataValidation", target: target("E5"), params: { applyToMatching: true } }).id);
    expect(book.dataValidations("sheet")).toEqual([before[2]]);
    await book.undo("undo-matching-validation-clear");
    expect(book.dataValidations("sheet")).toEqual(before);
  } finally { await book.close(); }
});

it("follows cross-sheet sources through changes, scoped permissions, deletion and undo", async () => {
  let canChangeRules = true;
  const source = parseWorkbookRange("lookup", "A1:A2");
  const book = await openWorkbook({ ...seed, sheets: [...seed.sheets, { ...seed.sheets[0]!, id: "lookup", name: "Lookup" }] },
    { authorizeWrite: scopes => canChangeRules || scopes.every(scope => scope.sheetId !== "sheet") });
  const destination = { sheetId: "sheet", row: 1, column: 2 };
  try {
    await book.commit(prepare(book, rule("C2", { type: "list", source: { kind: "range", sheetId: source.sheetId, a1: "A1:A2" },
      alert: { level: "stop" } }), { ...set("A2", true), target: parseWorkbookRange("lookup", "A2") }, set("C2", true)).id);
    expect(book.validationAt(destination)?.options).toEqual(["001", true]);
    const insert = { name: "insertRows", target: source, params: { position: "before" } };
    canChangeRules = false;
    expect(() => prepare(book, insert)).toThrow(expect.objectContaining({ code: "permission-denied" }));
    canChangeRules = true;
    await book.commit(prepare(book, insert).id);
    expect(book.validationAt(destination)).toMatchObject({
      options: ["001", true], rule: { definition: { source: { a1: "A3:A4", sheetId: "lookup" } } }
    });
    await book.commit(prepare(book, { name: "deleteWorksheet", target: source, params: {} }).id);
    expect(book.validationAt(destination)).toMatchObject({ options: [], rule: { definition: { source: { kind: "broken" } } } });
    await book.undo("restore-source-sheet");
    expect(book.validationAt(destination)?.options).toEqual(["001", true]);
    await book.undo("restore-source-range");
    expect(book.validationAt(destination)?.rule.definition).toMatchObject({ source: { a1: "A1:A2" } });
  } finally { await book.close(); }
});

it("uses the target sheet's scoped name and adjusts the bound references when it is renamed", async () => {
  const source = parseWorkbookRange("lookup", "A1");
  const book = await openWorkbook({ ...seed, sheets: [...seed.sheets, {
    id: "lookup", name: "Lookup", cells: [{ row: 0, column: 0, input: { kind: "value", value: true } }]
  }], definedNames: [
    { id: "global", name: "Choices", target: { kind: "range", range: target("A1") } },
    { id: "local", name: "Choices", scopeSheetId: "sheet", target: { kind: "range", range: source } }
  ] });
  const destination = { sheetId: "sheet", row: 1, column: 2 };
  try {
    await book.commit(prepare(book, rule("C2", { type: "list", source: { kind: "name", name: "choices" }, alert: { level: "stop" } }),
      set("C2", true)).id);
    const rename = { name: "defineWorkbookName", target: source, params: { id: "local", name: "LocalChoices", scopeSheetId: "sheet" } };
    await book.commit(prepare(book, rename).id);
    expect(book.validationAt(destination)).toMatchObject({ options: [true], rule: { definition: { source: { name: "LocalChoices" } } } });
    await book.undo("restore-list-name");
    expect(book.validationAt(destination)).toMatchObject({ options: [true], rule: { definition: { source: { name: "choices" } } } });
  } finally { await book.close(); }
});

it("requires advisory approval and rechecks live authorization before committing", async () => {
  let writable = true;
  const session = await openWorkbook(seed, { authorizeWrite: () => writable });
  try {
    await session.commit(prepare(session, rule("B2", { type: "whole", operator: "between", first: 1, second: 10,
      alert: { level: "warning", title: "Quantity", message: "Use 1–10." } })).id);
    const candidate = prepare(session, set("B2", 1.5));
    await expect(session.commit(candidate.id)).rejects.toMatchObject({ code: "validation-warning", issues: [
      { level: "warning", address: { row: 1, column: 1 }, title: "Quantity", message: "Use 1–10." }
    ] });
    writable = false;
    await expect(session.commit(candidate.id, { acceptValidationWarnings: true })).rejects.toMatchObject({ code: "permission-denied" });
    writable = true;
    await session.commit(candidate.id, { acceptValidationWarnings: true });
    await session.undo("undo-value");
    expect(session.readCell({ sheetId: "sheet", row: 1, column: 1 }).input).toBeNull();
    await session.redo("redo-value");
    expect(session.readCell({ sheetId: "sheet", row: 1, column: 1 }).input).toMatchObject({ value: 1.5 });
  } finally { await session.close(); }
});

it("sets a sparse progress column and enforces fractions without replacing earlier input", async () => {
  const session = await openWorkbook(seed);
  try {
    const column = "A2:A1048576";
    const config = prepare(session, rule(column, { type: "progress" }));
    expect(await session.commit(config.id)).toMatchObject({ changedCells: 0, revision: 1 });
    expect(session.snapshot().sheets[0]?.cells).toEqual(seed.sheets[0]?.cells);
    expect(session.validationAt({ sheetId: "sheet", row: 999999, column: 0 })?.rule.definition).toMatchObject({ type: "progress" });
    const invalid = prepare(session, set("A3", 0.25), set("A4", 1.01));
    await expect(session.commit(invalid.id)).rejects.toMatchObject({ code: "validation-blocked" });
    expect(session.revision).toBe(1);
    await session.commit(prepare(session, set("A3", 0.25)).id);
    await session.commit(prepare(session, { name: "deleteRows", target: target("B2"), params: {} }).id);
    expect(session.dataValidations("sheet")[0]?.range).toEqual(target(column));
    await session.undo("restore-row");
    await session.commit(prepare(session, { name: "clearDataValidation", target: target(column), params: {} }).id);
    expect(session.dataValidations("sheet")).toEqual([]);
    expect(session.readCell({ sheetId: "sheet", row: 2, column: 0 }).input).toEqual({ kind: "value", value: 0.25 });
    await session.undo("restore-progress");
    expect(session.validationAt({ sheetId: "sheet", row: 2, column: 0 })?.rule.definition.type).toBe("progress");
  } finally { await session.close(); }
});

it("validates typed text across sparse columns without changing existing inputs", async () => {
  const session = await openWorkbook(seed);
  try {
    const definitions = [
      ["B", "email", "probe+sheet@example.test"],
      ["C", "url", "example.test/path?row=2"],
      ["D", "mobile", "+8619900000000"],
      ["E", "citizenId", "110000200001019996"]
    ] as const;
    const config = prepare(session, ...definitions.map(([column, type]) => rule(column + "2:" + column + "1048576", { type })));
    expect(await session.commit(config.id)).toMatchObject({ changedCells: 0 });
    expect(session.snapshot().sheets[0]?.cells).toEqual(seed.sheets[0]?.cells);
    await session.commit(prepare(session, ...definitions.map(([column, , text]) => set(column + "2", text))).id);

    const attempt = prepare(session, set("B2", "other@example.test"), set("E2", "110000200001019990"));
    await expect(session.commit(attempt.id)).rejects.toMatchObject({ code: "validation-blocked" });
    expect(session.readCell({ sheetId: "sheet", row: 1, column: 1 }).input).toEqual({ kind: "value", value: "probe+sheet@example.test" });
    await expect(session.commit(prepare(session, set("C3", "file:///tmp/a")).id)).rejects.toMatchObject({ code: "validation-blocked" });
    await expect(session.commit(prepare(session, set("D2", 19900000000)).id)).rejects.toMatchObject({ code: "validation-blocked" });

    await session.commit(prepare(session, { name: "deleteRows", target: target("A1"), params: {} }).id);
    expect(session.dataValidations("sheet")[3]?.range).toEqual(target("E1:E1048576"));
    expect(session.readCell({ sheetId: "sheet", row: 0, column: 4 }).input).toEqual({ kind: "value", value: "110000200001019996" });
    await session.undo("restore-contacts");
    expect(session.dataValidations("sheet")[3]?.range).toEqual(target("E2:E1048576"));
  } finally { await session.close(); }
});

it("preserves neighboring rules, moves absolute list coordinates, and duplicates them in the new worksheet", async () => {
  const session = await openWorkbook(seed);
  try {
    const list = rule("C1:E4", { type: "list", source: { kind: "range", a1: "A1:A2" }, alert: { level: "stop" } });
    const clear = { name: "clearDataValidation", target: target("D2:D3"), params: {} };
    await session.commit(prepare(session, list, clear).id);
    expect(session.validationAt({ sheetId: "sheet", row: 1, column: 3 })).toBeNull();
    expect(session.dataValidations("sheet")).toHaveLength(4);
    const insert = { name: "insertRows", target: target("A2"), params: {} };
    await session.commit(prepare(session, insert).id);
    expect(session.validationAt({ sheetId: "sheet", row: 2, column: 2 })?.rule.definition).toMatchObject({
      source: { kind: "range", a1: "A1:A3" }
    });
    const newSheetId = "00000000-0000-4000-8000-000000000032";
    const copy = { name: "duplicateWorksheet", target: target("A1"), params: { name: "Copy", newSheetId } };
    await session.commit(prepare(session, copy).id);
    expect(session.validationAt({ sheetId: newSheetId, row: 2, column: 2 })?.options).toEqual(["001", 2]);
    await session.undo("undo-copy");
    await session.undo("undo-insert");
    expect(session.validationAt({ sheetId: "sheet", row: 1, column: 2 })?.rule.definition).toMatchObject({
      source: { kind: "range", a1: "A1:A2" }
    });
  } finally { await session.close(); }
});

it.each([
  [{ type: "decimal", operator: "greaterThan", first: 0 }, 0.01, 0],
  [{ type: "date", operator: "greaterThanOrEqual", first: 0 }, 2_957_003, 2_957_004],
  [{ type: "time", operator: "lessThanOrEqual", first: 0.75 }, 0.5, 24],
  [{ type: "textLength", operator: "notBetween", first: 2, second: 4 }, "ABCDE", "ABC"]
] as const)("uses native value semantics for %j", async (definition, good, bad) => {
  const session = await openWorkbook({ ...seed, dateSystem: "1904" });
  try {
    await session.commit(prepare(session, rule("B2", { ...definition, alert: { level: "stop" }, allowBlank: true }), set("B2", good)).id);
    await expect(session.commit(prepare(session, set("B2", bad)).id)).rejects.toMatchObject({ code: "validation-blocked" });
    expect(session.readCell({ sheetId: "sheet", row: 1, column: 1 }).input).toEqual({ kind: "value", value: good });
    await session.commit(prepare(session, set("B2", null)).id);
    expect(session.readCell({ sheetId: "sheet", row: 1, column: 1 }).input).toBeNull();
  } finally { await session.close(); }
});

it("validates distinct multi-selection labels against the same source as a typed single selection", async () => {
  const book = await openWorkbook(seed);
  try {
    const source = { kind: "range", a1: "A1:A3" };
    const single = { type: "list", source, allowBlank: true, alert: { level: "stop" } };
    await book.commit(prepare(book,
      set("A3", "comma,value"),
      rule("B1", single),
      rule("C1", { ...single, multiple: true, optionColors: [] }),
      rule("D1", { ...single, source: { kind: "options", values: ["Open", "Paid"] },
        multiple: true, optionColors: ["#336699", null] }),
      set("B1", 2), set("C1", "2,001"), set("D1", "Paid,Open")
    ).id);
    const point = { sheetId: "sheet", row: 0, column: 2 };
    expect(book.validationAt(point)?.options).toEqual(["001", 2]);
    expect(book.validationAt({ ...point, column: 1 })?.options).toEqual(["001", 2, "comma,value"]);
    expect(book.validationAt({ ...point, column: 3 })?.rule.definition).toMatchObject({
      multiple: true, optionColors: ["#336699"]
    });
    for (const invalid of ["2,2", "comma,value", "001,missing", "001,"]) {
      await expect(book.commit(prepare(book, set("C1", invalid)).id)).rejects.toMatchObject({ code: "validation-blocked" });
    }
    await expect(book.commit(prepare(book, set("D1", "PAID,paid")).id)).rejects.toMatchObject({ code: "validation-blocked" });
    await book.commit(prepare(book, set("C1", "001")).id);
    expect(book.readCell(point).input).toEqual({ kind: "value", value: "001" });
    await book.undo("undo-deselection");
    expect(book.readCell(point).input).toEqual({ kind: "value", value: "2,001" });
  } finally { await book.close(); }
});

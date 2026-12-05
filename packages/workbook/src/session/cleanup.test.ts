import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall, type WorkbookSession, type WorkbookSnapshot } from "../index";

const seed: WorkbookSnapshot = {
  id: "cleanup", name: "Orders", version: 1, revision: 0, dateSystem: "1904", sheets: [
    { id: "source", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Order" } },
      { row: 1, column: 0, input: { kind: "value", value: "Box" } },
      { row: 1, column: 1, input: { kind: "value", value: "10" } },
      { row: 2, column: 0, input: { kind: "value", value: "box" } },
      { row: 2, column: 1, input: { kind: "value", value: "20" } },
      { row: 3, column: 0, input: { kind: "value", value: "001" } },
      { row: 3, column: 1, input: { kind: "value", value: "30" } },
      { row: 4, column: 0, input: { kind: "value", value: 1 } },
      { row: 4, column: 1, input: { kind: "value", value: "40" } },
      { row: 2, column: 2, input: { kind: "value", value: "outside" } },
      { row: 1, column: 3, input: { kind: "value", value: '0007,"North, Division",1904-01-02,=A1' } },
      { row: 2, column: 3, input: { kind: "value", value: "0088,,1904-01-03,=A2" } },
      { row: 1, column: 4, input: { kind: "value", value: "1.234,50" } },
      { row: 2, column: 4, input: { kind: "value", value: "0007" } },
      { row: 3, column: 4, input: { kind: "value", value: "1234567890123456" } },
      { row: 4, column: 4, input: { kind: "value", value: "0,45" } }
    ], formats: [{ row: 3, column: 1, format: { bold: true } }] },
    { id: "output", name: "Output", cells: [{ row: 1, column: 2, input: { kind: "value", value: "reserved" } }] }
  ]
};

/** @param workbook - Active workbook. @param address - A1 cell in one worksheet. @param sheetId - Stable source ID.
 * @returns Authored input, without its display format. */
function read(workbook: WorkbookSession, address: string, sheetId = "source") {
  const cell = parseWorkbookRange(sheetId, address);
  return workbook.readCell({ sheetId, row: cell.startRow, column: cell.startColumn }).input;
}

let operations = 0;
/** @param workbook - Current owner. @param command - Described invocation. @returns Detached candidate. */
function prepare(workbook: WorkbookSession, command: WorkbookCommandCall) {
  return workbook.prepare({ operationId: "cleanup-" + ++operations, baseRevision: workbook.revision, commands: [command] });
}

it("previews typed duplicate keys and preserves row data, formats and unaffected columns through undo", async () => {
  const workbook = await openWorkbook(seed);
  try {
    const range = parseWorkbookRange("source", "A1:B5");
    const options = { columns: ["A"], header: true };
    const preview = workbook.previewDataCleanup(range, { kind: "deduplicateRows", options });
    expect(preview).toMatchObject({ removedRows: 1, retainedRows: 3, sample: [{ row: 2, retainedRow: 1 }] });
    expect(workbook.revision).toBe(0);
    await workbook.commit(prepare(workbook, { name: "deduplicateRows", target: range, params: options }).id);
    expect(read(workbook, "A3")).toEqual({ kind: "value", value: "001" });
    expect(read(workbook, "A4")).toEqual({ kind: "value", value: 1 });
    expect(read(workbook, "A5")).toBeNull();
    expect(read(workbook, "C3")).toEqual({ kind: "value", value: "outside" });
    expect(workbook.readFormat({ sheetId: "source", row: 2, column: 1 }).bold).toBe(true);
    await workbook.undo("restore-duplicate-rows");
    expect(read(workbook, "A3")).toEqual({ kind: "value", value: "box" });
    expect(workbook.readFormat({ sheetId: "source", row: 3, column: 1 }).bold).toBe(true);
  } finally { await workbook.close(); }
});

it("marks each duplicate group in place using typed results and the reviewed write scopes", async () => {
  const records = [["Order", "Region", "Amount"], ["A", "East", 250], ["B", "North", 125], ["A", "East", 250],
    ["a", "East", 250], ["B", "North", 125], ["A", "East", 250], [null, null, null], ["A", "South", 250]];
  const cells = records.flatMap((record, row) => record.flatMap((value, column) => value === null ? [] : [{ row, column,
    input: row === 5 && column === 2 ? { kind: "formula" as const, formula: "=100+25" } : { kind: "value" as const, value } }]));
  let allowed = true;
  const workbook = await openWorkbook({
    ...seed,
    formulaResults: [{ sheetId: "source", row: 5, column: 2, result: { status: "value", value: 125 } }],
    sheets: [{
      id: "source", name: "Orders", cells,
      hyperlinks: [{ row: 3, column: 0, hyperlink: { target: { kind: "external", href: "https://example.test/order" } } }],
      formats: [{ row: 1, column: 2, format: { bold: true, background: "#f1ebd9" } }],
      dimensions: { rows: [{ first: 6, last: 6, hidden: true }], columns: [] }
    }]
  }, { authorizeWrite: targets => allowed && targets.every(target => target.startRow >= 1 && target.endRow <= 5) });
  try {
    const range = parseWorkbookRange("source", "A1:C9");
    const options = { columns: ["A", "B", "C"], header: true };
    const kind = "highlightDuplicateRows";
    expect(workbook.previewDataCleanup(range, { kind, options })).toMatchObject({ groupCount: 2, matchedRows: 4, changedCells: 12,
      skippedRows: 2, sample: [{ row: 1, group: 1 }, { row: 2, group: 2 }, { row: 3, group: 1 }, { row: 5, group: 2 }] });
    expect(workbook.previewDataCleanup(range, { kind, options: { ...options, caseSensitive: false, includeHidden: true } }))
      .toMatchObject({ matchedRows: 6, skippedRows: 1 });
    const edit = prepare(workbook, { name: kind, target: range, params: options });
    allowed = false;
    await expect(workbook.commit(edit.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(workbook.revision).toBe(0);
    allowed = true;
    await workbook.commit(edit.id);
    /** @param row - Physical row. @param column - Physical column. @returns Style after applying a group fill. */
    function format(row: number, column: number) { return workbook.readFormat({ sheetId: "source", row, column }); }
    expect(format(1, 0).background).toBeTruthy();
    expect(format(1, 2)).toMatchObject({ bold: true, background: format(1, 0).background });
    expect(format(3, 1).background).toBe(format(1, 0).background);
    expect(format(2, 0).background).not.toBe(format(1, 0).background);
    expect(format(4, 2).background).toBeFalsy();
    expect(format(6, 2).background).toBeFalsy();
    expect(read(workbook, "C6")).toEqual({ kind: "formula", formula: "=100+25" });
    expect(workbook.readCell({ sheetId: "source", row: 3, column: 0 }).hyperlink?.target).toEqual({ kind: "external", href: "https://example.test/order" });
    await workbook.undo("restore-number-and-style");
    expect(format(1, 2)).toMatchObject({ bold: true, background: "#f1ebd9" });
    expect(format(3, 1).background).toBeFalsy();

    const previous = prepare(workbook, { name: kind, target: range, params: options });
    await workbook.commit(prepare(workbook, { name: "setCells", target: parseWorkbookRange("source", "C2"), params: { value: 251 } }).id);
    await expect(workbook.commit(previous.id)).rejects.toMatchObject({ code: "stale-revision" });
    expect(format(3, 1).background).toBeFalsy();
  } finally { await workbook.close(); }
});

it("previews quoted fields, applies native dates and checks only the actual destination for write permission", async () => {
  let allowed = true;
  const workbook = await openWorkbook(seed, { authorizeWrite: ranges => allowed && ranges.every(range => range.sheetId === "output") });
  try {
    const range = parseWorkbookRange("source", "D2:D3");
    const options = {
      mode: { type: "delimited" as const, delimiters: [","], quote: "double" as const },
      columns: [{ column: 2, type: "dateYmd" as const }],
      destination: { sheetId: "output", cell: "A2" }
    };
    const preview = workbook.previewDataCleanup(range, { kind: "splitTextToColumns", options });
    expect(preview).toMatchObject({ output: parseWorkbookRange("output", "A2:D3"), collisions: 1,
      sample: [{ row: 1, values: ["0007", "North, Division", 1, "=A1"] }, { row: 2, values: ["0088", null, 2, "=A2"] }] });
    expect(() => prepare(workbook, { name: "splitTextToColumns", target: range, params: options })).toThrow(/overwrite/u);
    const edit = prepare(workbook, { name: "splitTextToColumns", target: range, params: { ...options, overwrite: true } });
    allowed = false;
    await expect(workbook.commit(edit.id)).rejects.toMatchObject({ code: "permission-denied" });
    allowed = true;
    await workbook.commit(edit.id);
    expect(read(workbook, "C2", "output")).toEqual({ kind: "value", value: 1 });
    expect(workbook.readFormat({ sheetId: "output", row: 1, column: 2 }).numberFormat).toBe("yyyy-mm-dd");
    expect(read(workbook, "D2", "output")).toEqual({ kind: "value", value: "=A1" });
    expect(read(workbook, "D2")).toMatchObject({ value: expect.stringContaining("0007,") });
    await workbook.undo("restore-output");
    expect(read(workbook, "C2", "output")).toEqual({ kind: "value", value: "reserved" });
  } finally { await workbook.close(); }
});

it("normalizes locale-specific number text while protecting identifiers and precision", async () => {
  const workbook = await openWorkbook(seed);
  try {
    const range = parseWorkbookRange("source", "E2:E5");
    const options = { decimal: "comma" as const, grouping: "dot" as const };
    const preview = workbook.previewDataCleanup(range, { kind: "convertTextToNumbers", options });
    expect(preview).toMatchObject({ converted: 2, identifiers: 1, precision: 1 });
    await workbook.commit(prepare(workbook, { name: "convertTextToNumbers", target: range, params: options }).id);
    expect(read(workbook, "E2")).toEqual({ kind: "value", value: 1234.5 });
    expect(read(workbook, "E3")).toEqual({ kind: "value", value: "0007" });
    expect(read(workbook, "E5")).toEqual({ kind: "value", value: 0.45 });
    await workbook.undo("restore-text");
    expect(read(workbook, "E2")).toEqual({ kind: "value", value: "1.234,50" });
  } finally { await workbook.close(); }
});

it("removes ordinary spaces from authored text while retaining text types and character styles", async () => {
  const number = { kind: "value" as const, value: " 00 12 ", textRuns: [
    { start: 1, end: 4, style: { bold: true } }, { start: 4, end: 6, style: { italic: true } }
  ] };
  const otherSpaces = "A\u3000B\u00a0\t\nC";
  const formula = { kind: "formula" as const, formula: '="A B"' };
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: [
    { row: 0, column: 0, input: number },
    { row: 1, column: 0, input: { kind: "value", value: otherSpaces } },
    { row: 2, column: 0, input: { kind: "value", value: "   " } },
    { row: 3, column: 0, input: formula },
    { row: 4, column: 0, input: { kind: "value", value: "Outside selection" } }
  ] }] }, { authorizeWrite: scopes => scopes.every(range => range.startColumn === 0 && range.endColumn === 0
    && range.startRow === range.endRow && (range.startRow === 0 || range.startRow === 2)) });
  try {
    const target = parseWorkbookRange("source", "A1:A4");
    const preview = workbook.previewDataCleanup(target, { kind: "removeCellSpaces", options: {} });
    expect(preview).toMatchObject({ changedCells: 2, sample: [{ before: " 00 12 ", after: "0012" }, { before: "   ", after: null }] });
    expect(workbook.revision).toBe(0);
    const command = { name: "removeCellSpaces", target, params: {} };
    await workbook.commit(prepare(workbook, command).id);
    expect(read(workbook, "A1")).toEqual({ kind: "value", value: "0012", textRuns: [
      { start: 0, end: 2, style: { bold: true } }, { start: 2, end: 4, style: { italic: true } }
    ] });
    expect(read(workbook, "A2")).toEqual({ kind: "value", value: otherSpaces });
    expect(read(workbook, "A3")).toBeNull();
    expect(read(workbook, "A4")).toEqual(formula);
    expect(read(workbook, "A5")).toEqual({ kind: "value", value: "Outside selection" });
    expect(() => prepare(workbook, command)).toThrow(/ordinary spaces/u);
    await workbook.undo("restore-spaces");
    expect(read(workbook, "A1")).toEqual(number);
  } finally { await workbook.close(); }
});

it("skips hidden rows and authorizes only the moved or cleared cells", async () => {
  const workbook = await openWorkbook(seed, {
    appearance: { sheets: new Map([["source", { rows: new Map([[3, { hidden: true }]]), columns: [], merges: [], cellStyles: {}, showGridlines: true }]]),
      styles: [] },
    authorizeWrite: ranges => ranges.length > 0 && ranges.every(({ startRow, endRow }) => startRow >= 1 && (endRow < 3 || startRow > 3))
  });
  try {
    const range = parseWorkbookRange("source", "A1:B5");
    const options = { columns: ["A"], header: true };
    expect(workbook.previewDataCleanup(range, { kind: "deduplicateRows", options })).toMatchObject({ skippedRows: 1, removedRows: 1 });
    await workbook.commit(prepare(workbook, { name: "deduplicateRows", target: range, params: options }).id);
    expect(read(workbook, "A3")).toEqual({ kind: "value", value: 1 });
    expect(read(workbook, "A4")).toEqual({ kind: "value", value: "001" });
    expect(read(workbook, "A5")).toBeNull();
  } finally { await workbook.close(); }
});

it("splits fixed Unicode character positions, omits skipped fields and retains missing destination fields", async () => {
  const book = await openWorkbook({ ...seed, sheets: [
    { id: "source", name: "Source", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "🧪甲乙丙" } },
      { row: 1, column: 0, input: { kind: "value", value: "甲" } },
      { row: 1, column: 4, input: { kind: "value", value: "keep" } }
    ] }
  ] });
  try {
    const range = parseWorkbookRange("source", "A1:A2");
    const options = { mode: { type: "fixed" as const, cuts: [1, 3] },
      columns: [{ column: 1, type: "skip" as const }], destination: { cell: "D1" } };
    const preview = book.previewDataCleanup(range, { kind: "splitTextToColumns", options });
    expect(preview).toMatchObject({ fieldCount: 3, columns: [0, 2], collisions: 0, sample: [
      { row: 0, values: ["🧪", "丙"] }, { row: 1, values: ["甲"] }
    ] });
    await book.commit(prepare(book, { name: "splitTextToColumns", target: range, params: options }).id);
    expect(read(book, "E1")).toEqual({ kind: "value", value: "丙" });
    expect(read(book, "E2")).toEqual({ kind: "value", value: "keep" });
  } finally { await book.close(); }
});

it("fills from variable-length examples, checks only actual write cells and undoes the operation together", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: [
    ...["0007", "0021", "1950", "0038", "1024"].map((value, index) => ({ row: index + 1, column: 0, input: { kind: "value" as const, value } })),
    ...["华南", "华北大区", "上海", "华东", "西南"].map((value, index) => ({ row: index + 1, column: 1, input: { kind: "value" as const, value } })),
    { row: 1, column: 2, input: { kind: "value", value: "0007-华南" } },
    { row: 2, column: 2, input: { kind: "value", value: "0021-华北大区" } },
    { row: 5, column: 2, input: { kind: "formula", formula: '=A6&"-"&B6' } }
  ] }] }, {
    appearance: { sheets: new Map([["source", { rows: new Map([[3, { hidden: true }]]), columns: [], merges: [], cellStyles: {}, showGridlines: true }]]), styles: [] },
    authorizeWrite: scopes => scopes.every(range => range.startRow === 4 && range.endRow === 4 && range.startColumn === 2 && range.endColumn === 2)
  });
  try {
    const target = parseWorkbookRange("source", "A1:C6");
    const options = { column: "C", sourceColumns: ["A", "B"], header: true };
    expect(workbook.previewDataCleanup(target, { kind: "fillFromExamples", options })).toMatchObject({
      examples: 2, skippedRows: 1, selectedPattern: 1, patterns: [{ filled: 1, unmatched: 0, sample: [{ row: 4, value: "0038-华东" }] }]
    });
    expect(workbook.revision).toBe(0);
    await workbook.commit(prepare(workbook, { name: "fillFromExamples", target, params: options }).id);
    expect(read(workbook, "C2")).toEqual({ kind: "value", value: "0007-华南" });
    expect(read(workbook, "C4")).toBeNull();
    expect(read(workbook, "C5")).toEqual({ kind: "value", value: "0038-华东" });
    expect(read(workbook, "C6")).toEqual({ kind: "formula", formula: '=A6&"-"&B6' });
    await workbook.undo("restore-examples");
    expect(read(workbook, "C5")).toBeNull();
    expect(read(workbook, "C3")).toEqual({ kind: "value", value: "0021-华北大区" });
    expect(() => prepare(workbook, { name: "fillFromExamples", target, params: { ...options, includeHidden: true } })).toThrow();
  } finally { await workbook.close(); }
});

it("requires a candidate choice when the same examples imply different destination values", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "alpha" } },
    { row: 0, column: 1, input: { kind: "value", value: "alpha" } },
    { row: 0, column: 2, input: { kind: "value", value: "alpha" } },
    { row: 1, column: 0, input: { kind: "value", value: "beta" } },
    { row: 1, column: 1, input: { kind: "value", value: "gamma" } }
  ] }] });
  try {
    const target = parseWorkbookRange("source", "A1:C2");
    const options = { column: "C" };
    expect(workbook.previewDataCleanup(target, { kind: "fillFromExamples", options })).toMatchObject({
      requiresChoice: true, patterns: [{ id: 1, sample: [{ row: 1, value: "beta" }] }, { id: 2, sample: [{ row: 1, value: "gamma" }] }]
    });
    expect(() => prepare(workbook, { name: "fillFromExamples", target, params: options })).toThrow(/choose.*pattern/i);
    expect(read(workbook, "C2")).toBeNull();
    await workbook.commit(prepare(workbook, { name: "fillFromExamples", target, params: { ...options, pattern: 2 } }).id);
    expect(read(workbook, "C2")).toEqual({ kind: "value", value: "gamma" });
  } finally { await workbook.close(); }
});

it("extracts and pads tokens while preserving native example types and leaving unmatched rows empty", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: [
    ...["发货-7", "取消-321", "转交-9", "待处理"].map((value, row) => ({ row, column: 0, input: { kind: "value" as const, value } })),
    { row: 0, column: 1, input: { kind: "value", value: "0007" } },
    { row: 1, column: 1, input: { kind: "value", value: "0321" } },
    { row: 0, column: 2, input: { kind: "value", value: 7 } },
    { row: 1, column: 2, input: { kind: "value", value: 321 } }
  ] }] });
  try {
    const text = parseWorkbookRange("source", "A1:B4");
    const native = parseWorkbookRange("source", "A1:C4");
    const options = { column: "B", sourceColumns: ["A"] };
    const preview = workbook.previewDataCleanup(text, { kind: "fillFromExamples", options });
    expect(preview).toMatchObject({ examples: 2, patterns: [{ filled: 1, unmatched: 1, sample: [{ row: 2, value: "0009" }] }] });
    await workbook.commit(prepare(workbook, { name: "fillFromExamples", target: text, params: options }).id);
    await workbook.commit(prepare(workbook, { name: "fillFromExamples", target: native, params: { ...options, column: "C" } }).id);
    expect(read(workbook, "B3")).toEqual({ kind: "value", value: "0009" });
    expect(read(workbook, "C3")).toEqual({ kind: "value", value: 9 });
    expect(read(workbook, "C4")).toBeNull();
  } finally { await workbook.close(); }
});

it("rejects example fill atomically if an output cell fails data validation", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: [
    ...[7, 8, 9].map((value, row) => ({ row, column: 0, input: { kind: "value" as const, value } })),
    { row: 0, column: 1, input: { kind: "value", value: 7 } }
  ] }] });
  try {
    await workbook.commit(prepare(workbook, { name: "setDataValidation", target: parseWorkbookRange("source", "B3"),
      params: { type: "whole", operator: "lessThan", first: 9, alert: { level: "stop" } } }).id);
    const target = parseWorkbookRange("source", "A1:B3");
    const candidate = prepare(workbook, { name: "fillFromExamples", target, params: { column: "B" } });
    await expect(workbook.commit(candidate.id)).rejects.toMatchObject({ code: "validation-blocked", issues: [{ address: { row: 2, column: 1 } }] });
    expect(workbook.revision).toBe(1);
    expect(read(workbook, "B2")).toBeNull();
    expect(read(workbook, "B3")).toBeNull();
  } finally { await workbook.close(); }
});

it("detects a consistent delimiter family, preserves quoted fields and skips unrelated records", async () => {
  const texts = ['0007,"North, Division",125', '0088，华东，30', '0091,华南,75', '单独备注'];
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: texts.map((value, row) =>
    ({ row, column: 0, input: { kind: "value", value } })) }] });
  try {
    const target = parseWorkbookRange("source", "A1:A4");
    const options = { mode: { type: "auto" as const }, destination: { cell: "C1" } };
    expect(workbook.previewDataCleanup(target, { kind: "splitTextToColumns", options })).toMatchObject({
      detectedDelimiters: [",", "，"], fieldCount: 3, splitRows: 3, skippedRows: 1, sample: [
        { values: ["0007", "North, Division", 125] }, { values: ["0088", "华东", 30] }, { values: ["0091", "华南", 75] }
      ]
    });
    await workbook.commit(prepare(workbook, { name: "splitTextToColumns", target, params: options }).id);
    expect(read(workbook, "C1")).toEqual({ kind: "value", value: "0007" });
    expect(read(workbook, "C4")).toBeNull();
    expect(read(workbook, "A4")).toEqual({ kind: "value", value: "单独备注" });
    await workbook.undo("undo-inferred-split");
    expect(read(workbook, "C1")).toBeNull();
  } finally { await workbook.close(); }
});

it("requires an explicit delimiter for ambiguous separators and numbers with commas", async () => {
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: [
    ...["1,234", "2,345"].map((value, row) => ({ row, column: 0, input: { kind: "value" as const, value } })),
    ...["甲,乙|丙", "丁,戊|己"].map((value, row) => ({ row, column: 1, input: { kind: "value" as const, value } }))
  ] }] });
  try {
    for (const range of ["A1:A2", "B1:B2"]) expect(() => workbook.previewDataCleanup(parseWorkbookRange("source", range),
      { kind: "splitTextToColumns", options: { mode: { type: "auto" } } })).toThrow(/choose a delimiter/iu);
  } finally { await workbook.close(); }
});

it("extracts keyed fields in selected order, preserves field gaps and diagnoses duplicate labels", async () => {
  const texts = ["备注：加急；实收=125.00；订单号：0007", "订单号=0088 | 备注=带小票", "订单号:0099 订单号:0001",
    "实收:  备注:备查", "未匹配的备注"];
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: texts.map((value, row) =>
    ({ row, column: 0, input: { kind: "value", value } })) }] });
  try {
    const options = { mode: { type: "labels" as const, labels: ["订单号", "实收", "备注"] }, destination: { cell: "C1" } };
    const range = parseWorkbookRange("source", "A1:A2");
    expect(workbook.previewDataCleanup(range, { kind: "splitTextToColumns", options })).toMatchObject({
      fieldCount: 3, sample: [{ values: ["0007", 125, "加急"] }, { values: ["0088", null, "带小票"] }]
    });
    expect(() => workbook.previewDataCleanup(parseWorkbookRange("source", "A1:A3"), { kind: "splitTextToColumns", options }))
      .toThrow(/source row 3.*duplicate label/iu);
    expect(workbook.previewDataCleanup(parseWorkbookRange("source", "A4:A5"), {
      kind: "splitTextToColumns", options: { ...options, destination: { cell: "C4" } }
    })).toMatchObject({ splitRows: 1, skippedRows: 1, sample: [{ values: [null, "", "备查"] }] });
    await workbook.commit(prepare(workbook, { name: "splitTextToColumns", target: range, params: options }).id);
    expect(read(workbook, "C2")).toEqual({ kind: "value", value: "0088" });
    expect(read(workbook, "D2")).toBeNull();
    expect(read(workbook, "E2")).toEqual({ kind: "value", value: "带小票" });
  } finally { await workbook.close(); }
});

it("checks each free-text extraction against its own row and writes typed results beside the original", async () => {
  const first = "收到125元，订单0007请在1904-01-05前寄出。";
  const second = "1904-01-07前给0088补发，暂未收款。";
  const workbook = await openWorkbook({ ...seed, sheets: [{ id: "source", name: "Orders", cells: [
    { row: 1, column: 0, input: { kind: "value", value: first } },
    { row: 2, column: 0, input: { kind: "value", value: second } },
    { row: 3, column: 0, input: { kind: "value", value: "账单另附。" } },
    { row: 4, column: 0, input: { kind: "formula", formula: '= "没有字面原文"' } }
  ] }] });
  try {
    const target = parseWorkbookRange("source", "A2:A5");
    const fields = ["订单号", "实收", "发货期限"];
    const records = [
      { row: 3, values: ["0088", null, "1904-01-07"] },
      { row: 2, values: ["0007", "125", "1904-01-05"] },
      { row: 4, values: [null, null, null] }
    ];
    const options = { mode: { type: "extract" as const, fields, records }, destination: { cell: "C2" },
      columns: [{ column: 2, type: "dateYmd" as const }] };
    /** @param proposed - Candidate rows to check. @returns Read-only native split plan. */
    function preview(proposed: typeof records) {
      return workbook.previewDataCleanup(target, { kind: "splitTextToColumns", options: {
        ...options, mode: { ...options.mode, records: proposed }
      } });
    }
    expect(preview(records)).toMatchObject({ fieldNames: fields, splitRows: 2, skippedRows: 2, changedCells: 5,
      sample: [{ row: 1, values: ["0007", 125, 4] }, { row: 2, values: ["0088", null, 6] }] });
    expect(() => preview([{ row: 3, values: ["0007", null, "1904-01-07"] }])).toThrow(/source row 3.*field 1.*not found/iu);
    expect(() => preview([{ row: 5, values: ["没有字面原文", null, null] }])).toThrow(/source row 5.*literal text/iu);
    expect(() => preview([{ row: 6, values: ["0088", null, null] }])).toThrow(/row 6.*outside/iu);
    expect(() => preview([records[0]!, records[0]!])).toThrow(/row 3.*more than once/iu);
    expect(() => preview([{ row: 3, values: ["0088"] }])).toThrow(/row 3.*3 fields/iu);
    expect(() => workbook.previewDataCleanup(target, { kind: "splitTextToColumns", options: {
      ...options, destination: { cell: "A2" }
    } })).toThrow(/destination outside/iu);
    expect(workbook.revision).toBe(0);

    const candidate = prepare(workbook, { name: "splitTextToColumns", target, params: options });
    expect(candidate.cleanupEffects).toMatchObject([{ fieldNames: fields }]);
    await workbook.commit(candidate.id);
    expect(read(workbook, "A2")).toEqual({ kind: "value", value: first });
    expect(read(workbook, "A3")).toEqual({ kind: "value", value: second });
    expect(read(workbook, "C2")).toEqual({ kind: "value", value: "0007" });
    expect(read(workbook, "D2")).toEqual({ kind: "value", value: 125 });
    expect(read(workbook, "D3")).toBeNull();
    expect(read(workbook, "E3")).toEqual({ kind: "value", value: 6 });
    expect(workbook.readFormat({ sheetId: "source", row: 2, column: 4 }).numberFormat).toBe("yyyy-mm-dd");
    await workbook.undo("undo-extraction");
    expect(read(workbook, "C2")).toBeNull();
    expect(read(workbook, "E3")).toBeNull();
  } finally { await workbook.close(); }
});

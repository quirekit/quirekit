import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "../index";

const snapshot: WorkbookSnapshot = { version: 1, id: "orders", name: "订单", revision: 0, sheets: [
  { id: "orders", name: "订单", cells: [
    { row: 0, column: 1, input: { kind: "value", value: "ABC" } },
    { row: 1, column: 0, input: { kind: "value", value: "Ａｂｃ" } },
    { row: 2, column: 0, input: { kind: "value", value: "x😀~*x", textRuns: [{ start: 3, end: 5, style: { bold: true } }] } },
    { row: 3, column: 0, input: { kind: "value", value: 12 } },
    { row: 4, column: 0, input: { kind: "formula", formula: "=A4*2" } }
  ] },
  { id: "summary", name: "汇总", cells: [
    { row: 1_048_575, column: 16_383, input: { kind: "value", value: "abc" } }
  ] }
] };
const orders = parseWorkbookRange("orders", "A1:XFD1048576");
const summary = parseWorkbookRange("summary", "A1:XFD1048576");

it("searches sparse worksheet ranges in the requested order and distinguishes values from authored input", async () => {
  const workbook = await openWorkbook(snapshot);
  try {
    const result = workbook.findCells([orders, summary], { query: "abc", order: "columns", wholeCell: true });
    expect(result).toMatchObject({ revision: 0, matches: [
      { address: { sheetId: "orders", row: 1, column: 0 }, value: "Ａｂｃ" },
      { address: { sheetId: "orders", row: 0, column: 1 }, value: "ABC" },
      { address: { sheetId: "summary", row: 1_048_575, column: 16_383 }, value: "abc" }
    ] });
    expect(workbook.findCells([orders], { query: "abc", matchWidth: true }).matches).toHaveLength(1);
    expect(workbook.findCells([orders], { query: "ABC", matchCase: true, matchWidth: true }).matches).toHaveLength(1);
    expect(workbook.findCells([orders], { query: "=A4", lookIn: "formulas" }).matches[0]).toMatchObject({ formula: "=A4*2" });
    expect(workbook.findCells([orders], { query: "=A4", lookIn: "values" }).matches).toHaveLength(0);
    expect(workbook.findCells([orders], { query: "12.00", lookIn: "values" },
      (_address, result) => result.status === "value" ? result.value === 12 ? "12.00" : String(result.value ?? "") : ""
    ).matches[0]).toMatchObject({ value: "12.00" });
    expect(workbook.findCells([orders], { query: "x?~~~*x", wholeCell: true, wildcards: true }).matches).toHaveLength(1);
  } finally { await workbook.close(); }
});

it("replaces only actual matches in one revision and retains character styles and text types", async () => {
  const workbook = await openWorkbook(snapshot, { authorizeWrite: ranges => ranges.every(range => range.startRow === range.endRow
    && range.startColumn === range.endColumn && (range.sheetId !== "orders" || range.startRow <= 2)) });
  const edit = { operationId: "replace", baseRevision: 0, commands: [
    { name: "replaceMatchingCells", target: orders, params: { query: "x", replacement: "00" } },
    { name: "replaceMatchingCells", target: summary, params: { query: "abc", replacement: "0007", wholeCell: true } }
  ] };
  const address = { sheetId: "orders", row: 2, column: 0 };
  try {
    const candidate = workbook.prepare(edit);
    expect(candidate.changedCells).toBe(2);
    expect(workbook.readCell(address).input).toMatchObject({ value: "x😀~*x" });
    await workbook.commit(candidate.id);
    expect(workbook.readCell(address).input).toEqual({
      kind: "value", value: "00😀~*00", textRuns: [{ start: 4, end: 6, style: { bold: true } }]
    });
    const end = { sheetId: "summary", row: 1_048_575, column: 16_383 };
    expect(workbook.readCell(end).input).toEqual({ kind: "value", value: "0007" });
    await workbook.undo("undo-replace");
    expect(workbook.readCell(address).input).toEqual(snapshot.sheets[0]!.cells[2]!.input);
    expect(workbook.readCell(end).input).toMatchObject({ value: "abc" });
    await workbook.redo("redo-replace");
    expect(workbook.readCell(end).input).toMatchObject({ value: "0007" });
    expect(() => workbook.prepare({ ...edit, operationId: "stale" })).toThrow(expect.objectContaining({ code: "stale-revision" }));
    expect(() => workbook.prepare({ ...edit, operationId: "denied", baseRevision: workbook.revision, commands: [
      { name: "replaceMatchingCells", target: orders, params: { query: "12", replacement: "13", wholeCell: true } }
    ] })).toThrow(expect.objectContaining({ code: "permission-denied" }));
  } finally { await workbook.close(); }
});

it("matches preceding draft changes and preserves literal leading equals signs", async () => {
  const workbook = await openWorkbook(snapshot);
  const target = parseWorkbookRange("orders", "A2");
  try {
    const candidate = workbook.prepare({ operationId: "chained", baseRevision: 0, commands: [
      { name: "setCells", target, params: { cells: [[{ kind: "value", value: "新 😀" }]] } },
      { name: "replaceMatchingCells", target: orders, params: { query: "新 ?", replacement: "=1+1", wildcards: true } }
    ] });
    await workbook.commit(candidate.id);
    expect(workbook.readCell({ sheetId: "orders", row: 1, column: 0 }).input).toEqual({ kind: "value", value: "=1+1" });
  } finally { await workbook.close(); }
});

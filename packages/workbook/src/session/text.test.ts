import { expect, it } from "vitest";
import { formatWorkbookText, openWorkbook, parseWorkbookInput, parseWorkbookRange, replaceWorkbookText, type WorkbookTextCell } from "../index";

it("keeps the literal value while editing and undoing character formats", async () => {
  const input: WorkbookTextCell = { kind: "value", value: "零😀星海" };
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "rich", name: "文本", sheets: [
    { id: "sheet", name: "文本", cells: [{ row: 0, column: 0, input }] }
  ] });
  const target = parseWorkbookRange("sheet", "A1");
  const cell = { sheetId: "sheet", row: 0, column: 0 };
  try {
    const validation = workbook.prepare({ operationId: "validate-input", baseRevision: 0, commands: [
      { name: "setDataValidation", target, params: { type: "textLength", operator: "lessThan", first: 5, alert: { level: "stop" } } }
    ] });
    await workbook.commit(validation.id);
    expect(() => workbook.prepare({ operationId: "split-emoji", baseRevision: workbook.revision, commands: [
      { name: "formatCellText", target, params: { start: 2, end: 3, style: { bold: true } } }
    ] })).toThrow(/Unicode/u);
    const candidate = workbook.prepare({ operationId: "format-runs", baseRevision: workbook.revision, commands: [
      { name: "formatCellText", target, params: { start: 1, end: 5, style: { color: "#4466BB" } } },
      { name: "formatCellText", target, params: { start: 3, end: 4, style: { color: null, bold: true } } }
    ] });
    await workbook.commit(candidate.id);
    expect(workbook.readCell(cell)).toMatchObject({
      input: { kind: "value", value: input.value, textRuns: [
        { start: 1, end: 3, style: { color: "#4466BB" } },
        { start: 3, end: 4, style: { bold: true } },
        { start: 4, end: 5, style: { color: "#4466BB" } }
      ] },
      result: { status: "value", value: input.value }
    });
    await workbook.undo("undo-runs");
    expect(workbook.readCell(cell).input).toEqual(input);
    await workbook.redo("redo-runs");
    expect(workbook.readCell(cell).input).toHaveProperty("textRuns");
  } finally { await workbook.close(); }
});

it("maps styled characters around replacement and distinguishes a literal leading sign from entry syntax", () => {
  const input = formatWorkbookText({ kind: "value", value: "a😀b字" }, { start: 1, end: 4 }, { italic: true });
  expect(replaceWorkbookText(input, "a😉b字")).toEqual({
    kind: "value", value: "a😉b字", textRuns: [{ start: 3, end: 4, style: { italic: true } }]
  });
  expect(parseWorkbookInput("0007")).toEqual({ kind: "value", value: "0007" });
  expect(parseWorkbookInput("'新值", "'旧值")).toEqual({ kind: "value", value: "'新值" });
  expect(parseWorkbookInput("''新值")).toEqual({ kind: "value", value: "'新值" });
  expect(parseWorkbookInput("=identifier", "=previous")).toEqual({ kind: "value", value: "=identifier" });
});

it("keeps authored long identifiers and decimal spellings beyond Excel precision", () => {
  for (const literal of ["110105200002290013", "1000000000000000", "1.1234567890123456", "1e-324"]) {
    expect(parseWorkbookInput(literal)).toEqual({ kind: "value", value: literal });
  }
  expect(parseWorkbookInput("123456789012345")).toEqual({ kind: "value", value: 123456789012345 });
  expect(parseWorkbookInput("1.25e16")).toEqual({ kind: "value", value: 1.25e16 });
});

import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, workbookRows, type WorkbookSnapshot } from "../../../index";

it("copies sparse whole columns with their attached rules and checks the destination's full write scope", async () => {
  const source = "source";
  const target = "target";
  const controls = parseWorkbookRange(source, "B2:B1048576");
  const merged = parseWorkbookRange(source, "C3:D3");
  const validation = parseWorkbookRange(source, "C2");
  const originals: WorkbookSnapshot = { version: 1, revision: 0, id: "book", name: "Book", sheets: [
    { id: source, name: "Source", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Ready" } },
      { row: 1, column: 2, input: { kind: "value", value: "Ready" } },
      { row: workbookRows - 1, column: 1, input: { kind: "value", value: true } }
    ], merges: [merged], checkboxes: [controls], validations: [{ range: validation, definition: {
      type: "list", source: { kind: "range", a1: "A1" }, alert: { level: "stop" }
    } }], conditionalFormats: [{ id: "format", ranges: [validation], predicate: { kind: "unique" },
      style: { background: "#DBEFAB" }, stopIfTrue: false }] },
    { id: target, name: "Target", cells: [{ row: 0, column: 3, input: { kind: "value", value: "Retain" } }] }
  ] };
  let destinationWritable = true;
  const book = await openWorkbook(originals, { authorizeWrite: ranges => ranges.every(range => range.sheetId === target && destinationWritable) });
  try {
    const baseline = book.snapshot().sheets;
    const insertion = { name: "insertCopiedColumns", target: parseWorkbookRange(target, "D1"), params: { source: { sheetId: source, range: "B:D" } } };
    expect(() => book.prepare({ operationId: "split", baseRevision: 0,
      commands: [{ ...insertion, params: { source: { sheetId: source, range: "C:C" } } }] })).toThrow(/合并区域/u);
    const candidate = book.prepare({ operationId: "copy-blocked", baseRevision: 0, commands: [insertion] });
    destinationWritable = false;
    await expect(book.commit(candidate.id)).rejects.toMatchObject({ code: "permission-denied" });
    expect(book.revision).toBe(0);
    destinationWritable = true;
    await book.commit(book.prepare({ operationId: "copy-enabled", baseRevision: 0, commands: [insertion] }).id);
    expect(book.readCell({ sheetId: target, row: workbookRows - 1, column: 3 }).input).toEqual({ kind: "value", value: true });
    expect(book.readCell({ sheetId: target, row: 0, column: 6 }).input).toMatchObject({ value: "Retain" });
    expect(book.checkboxRanges(target)).toEqual([parseWorkbookRange(target, "D2:D1048576")]);
    expect(book.mergedRanges(target)).toEqual([parseWorkbookRange(target, "E3:F3")]);
    expect(book.validationAt({ sheetId: target, row: 1, column: 4 })).toMatchObject({
      options: ["Ready"], rule: { definition: { source: { sheetId: source, a1: "A1" } } }
    });
    expect(book.conditionalFormats(target)).toMatchObject([{ ranges: [parseWorkbookRange(target, "E2")], style: { background: "#DBEFAB" } }]);
    expect(book.snapshot().sheets[0]).toEqual(baseline[0]);
    await book.undo("undo-copy");
    expect(book.snapshot().sheets[1]?.cells).toEqual(baseline[1]?.cells);
    expect(book.mergedRanges(target)).toEqual([]);
    expect(book.checkboxRanges(target)).toEqual([]);
    expect(book.dataValidations(target)).toEqual([]);
    expect(book.conditionalFormats(target)).toEqual([]);
  } finally { await book.close(); }
});

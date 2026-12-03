import { unzipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../index";

const original: WorkbookSnapshot = {
  id: "raw", name: "Orders", version: 1, revision: 0, dateSystem: "1904",
  sheets: [
    { id: "orders", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "Order" } },
      { row: 1, column: 0, input: { kind: "value", value: "Invoice" } },
      { row: 2, column: 0, input: { kind: "value", value: "Invoice" } },
      { row: 3, column: 0, input: { kind: "value", value: "Service" } },
      { row: 3, column: 1, input: { kind: "value", value: 0.35 } },
      { row: 2, column: 2, input: { kind: "value", value: "outside" } },
      { row: 1, column: 3, input: { kind: "value", value: "0007|1904-01-02|=A1" } },
      { row: 2, column: 3, input: { kind: "value", value: "0088|1904-01-03|=A2" } },
      { row: 3, column: 4, input: { kind: "value", value: "9 100,25" } }
    ], formats: [{ row: 3, column: 1, format: { bold: true, numberFormat: "0.0%" } }] },
    { id: "output", name: "Output", cells: [] },
    { id: "other", name: "Untouched", cells: [{ row: 0, column: 0, input: { kind: "value", value: 7 } }] }
  ]
};

it("round-trips compacted native styles, converted numbers and newly formatted dates through XLSX", async () => {
  const bytes = createXlsx(original);
  const file = openXlsx("Orders", bytes);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance, sortRestrictions: file.sortRestrictions });
  try {
    const orders = book.worksheets()[0]!.id, output = book.worksheets()[1]!.id;
    const edit = book.prepare({ operationId: "clean-imported-sheet", baseRevision: 0, commands: [
      { name: "deduplicateRows", target: parseWorkbookRange(orders, "A1:B4"), params: { columns: ["A"], header: true } },
      { name: "splitTextToColumns", target: parseWorkbookRange(orders, "D2:D3"), params: {
        mode: { type: "delimited", delimiters: ["|"] }, columns: [{ column: 1, type: "dateYmd" }],
        destination: { sheetId: output, cell: "A2" }
      } },
      { name: "convertTextToNumbers", target: parseWorkbookRange(orders, "E4"), params: { decimal: "comma", grouping: "space" } }
    ] });
    expect(edit.cleanupEffects?.map(effect => effect.kind)).toEqual(["deduplicateRows", "splitTextToColumns", "convertTextToNumbers"]);
    const receipt = await book.commit(edit.id);
    expect(receipt.sortedRanges).toBeUndefined();
    const saved = file.write(book.snapshot());
    expect(unzipSync(saved)["xl/worksheets/sheet3.xml"]).toEqual(unzipSync(bytes)["xl/worksheets/sheet3.xml"]);

    const reopened = openXlsx("Orders", saved);
    expect(reopened.restrictions).toEqual([]);
    const readable = await openWorkbook(reopened.snapshot, { appearance: reopened.appearance });
    try {
      expect(readable.readCell({ sheetId: orders, row: 2, column: 1 }).input).toEqual({ kind: "value", value: 0.35 });
      expect(readable.readFormat({ sheetId: orders, row: 2, column: 1 })).toMatchObject({ bold: true, numberFormat: "0.0%" });
      expect(readable.readCell({ sheetId: orders, row: 2, column: 2 }).input).toEqual({ kind: "value", value: "outside" });
      expect(readable.readCell({ sheetId: orders, row: 3, column: 4 }).input).toEqual({ kind: "value", value: 9100.25 });
      expect(readable.readCell({ sheetId: output, row: 1, column: 0 }).input).toEqual({ kind: "value", value: "0007" });
      expect(readable.readCell({ sheetId: output, row: 1, column: 1 }).input).toEqual({ kind: "value", value: 1 });
      expect(readable.readFormat({ sheetId: output, row: 1, column: 1 }).numberFormat).toBe("yyyy-mm-dd");
      expect(readable.readCell({ sheetId: output, row: 1, column: 2 }).input).toEqual({ kind: "value", value: "=A1" });
    } finally { await readable.close(); }
    await book.undo("undo-cleanup");
    expect(file.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

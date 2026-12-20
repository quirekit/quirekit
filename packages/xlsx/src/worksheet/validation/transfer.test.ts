import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

it("writes only a moved dropdown row with a sheet qualifier and restores the original package on undo", async () => {
  const bytes = createXlsx({ version: 1, id: "orders", revision: 0, name: "Orders", sheets: [
    { id: "orders", name: "Orders", cells: ["New", "Sent", "Paid"].map((value, row) =>
      ({ row, column: 0, input: { kind: "value", value } })),
      validations: [{ range: parseWorkbookRange("orders", "C1:C1048576"), definition: {
        type: "list", source: { kind: "range", relative: true, a1: "$A1" }, dropdown: true
      } }] },
    { id: "terms", name: "O'Brien", cells: [] }
  ] });
  const file = openXlsx("Orders", bytes);
  expect(file.restrictions).toEqual([]);
  const book = await openWorkbook(file.snapshot);
  try {
    const [orders, terms] = book.worksheets();
    await book.commit(book.prepare({ operationId: "cut-option", baseRevision: book.revision, commands: [
      { name: "moveCells", target: parseWorkbookRange(terms!.id, "E8"), params: { sourceSheetId: orders!.id, source: "A2" } }
    ] }).id);
    const written = file.write(book.snapshot());
    const xml = strFromU8(unzipSync(written)["xl/worksheets/sheet1.xml"]!);
    expect(xml.match(/<dataValidation\b/gu)).toHaveLength(3);
    expect(xml).toContain('sqref="C3:C1048576"');
    const saved = openXlsx("Reopened", written);
    expect(saved.restrictions).toEqual([]);
    const reopened = await openWorkbook(saved.snapshot);
    try {
      expect(reopened.dataValidations(orders!.id)).toEqual(book.dataValidations(orders!.id));
      expect(reopened.dataValidations(orders!.id)[1]?.definition).toMatchObject({
        source: { sheetId: terms!.id, relative: true, a1: "$E8" }
      });
      expect([0, 1, 2].map(row => reopened.validationAt({ sheetId: orders!.id, row, column: 2 })?.options))
        .toEqual([["New"], ["Sent"], ["Paid"]]);
    } finally { await reopened.close(); }
    await book.undo("undo-cut");
    expect(file.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

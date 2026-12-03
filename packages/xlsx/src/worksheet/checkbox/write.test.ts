import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const sheetId = "orders";
const source: WorkbookSnapshot = { version: 1, revision: 0, id: sheetId, name: "Orders", sheets: [{
  id: sheetId, name: "Orders", cells: [
    { row: 1, column: 1, input: { kind: "value", value: true } },
    { row: 2, column: 1, input: { kind: "value", value: false } },
    { row: 2, column: 2, input: { kind: "value", value: false } },
    { row: 3, column: 1, input: { kind: "value", value: "Already authored" } }
  ], formats: [{ row: 1, column: 1, format: { bold: true } }],
  checkboxes: [parseWorkbookRange(sheetId, "B2:B1048576"), parseWorkbookRange(sheetId, "C3")]
}] };
const sheetPath = "xl/worksheets/sheet1.xml";
const featurePath = "xl/featurePropertyBag/featurePropertyBag.xml";

it("saves Boolean cell controls with native styles and keeps the rest of a column sparse", async () => {
  const bytes = createXlsx(source);
  const parts = unzipSync(bytes);
  expect(strFromU8(parts["xl/_rels/workbook.xml.rels"]!)).toContain("relationships/FeaturePropertyBag");
  expect(strFromU8(parts["[Content_Types].xml"]!)).toContain("application/vnd.ms-excel.featurepropertybag+xml");
  expect(strFromU8(parts[featurePath]!)).toContain('<bag type="Checkbox"/>');
  expect(strFromU8(parts["xl/styles.xml"]!)).toContain('xfComplement i="0"');
  const native = strFromU8(parts[sheetPath]!);
  expect(native).toMatch(/<c r="B2"[^>]*\bt="b"[^>]*><v>1<\/v><\/c>/u);
  expect(native).toMatch(/<c r="B3"[^>]*\bt="b"[^>]*><v>0<\/v><\/c>/u);
  expect(native).toContain('<c r="B4" t="inlineStr">');
  expect(native.match(/<c /gu)).toHaveLength(4);
  expect(native).toContain('ref="B2:B1048576"');

  const file = openXlsx("Orders", bytes);
  const [sheet] = file.snapshot.sheets;
  const id = sheet!.id;
  expect(file.restrictions).toEqual([]);
  expect(sheet!.checkboxes).toEqual([parseWorkbookRange(id, "B2:B1048576"), parseWorkbookRange(id, "C3")]);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const candidate = book.prepare({ operationId: "remove-controls", baseRevision: book.revision, commands: [
      { name: "setCellCheckboxes", target: parseWorkbookRange(id, "B2:B1048576"), params: { enabled: false } }
    ] });
    await book.commit(candidate.id);
    const saved = openXlsx("After", file.write(book.snapshot()));
    expect(saved.snapshot.sheets[0]?.checkboxes).toEqual([parseWorkbookRange(id, "C3")]);
    expect(saved.snapshot.sheets[0]?.cells.map(cell => cell.input)).toEqual(source.sheets[0]?.cells.map(cell => cell.input));
    const reopened = await openWorkbook(saved.snapshot, { appearance: saved.appearance });
    try { expect(reopened.readFormat({ sheetId: id, row: 1, column: 1 })).toMatchObject({ bold: true }); }
    finally { await reopened.close(); }
    await book.undo("restore-controls");
    expect(file.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

it("keeps unsupported feature property bags read-only and preserves the original archive", () => {
  const parts = unzipSync(createXlsx(source));
  parts[featurePath] = strToU8(strFromU8(parts[featurePath]!).replace('type="Checkbox"', 'type="UnknownControl"'));
  const bytes = zipSync(parts);
  const file = openXlsx("Orders", bytes);
  expect(file.restrictions).toContain("暂未支持的单元格控件");
  expect(file.write(file.snapshot)).toEqual(bytes);
});

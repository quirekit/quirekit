import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookConditionalFormat, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const amounts = parseWorkbookRange("amounts", "B2:B5");
const formats: readonly WorkbookConditionalFormat[] = [
  { id: "stars", ranges: [parseWorkbookRange("amounts", "C2:C5")], style: {}, stopIfTrue: false,
    predicate: { kind: "iconSet", set: "3Stars", reverse: false, showValue: true, thresholds: [
      { type: "percentile", value: 30, inclusive: true }, { type: "formula", formula: "=$B$4", inclusive: false }
    ] } },
  { id: "arrows", ranges: [amounts], style: {}, stopIfTrue: false,
    predicate: { kind: "iconSet", set: "5Arrows", reverse: true, showValue: false, thresholds: [
      { type: "number", value: 15, inclusive: true }, { type: "number", value: 25, inclusive: false },
      { type: "percent", value: 60, inclusive: true }, { type: "formula", formula: "=$B$5", inclusive: false }
    ] } }
];
const sample: WorkbookSnapshot = { id: "icon-sets", name: "Amounts", revision: 0, version: 1, sheets: [
  { id: "amounts", name: "Amounts", conditionalFormats: formats, cells: [10, 20, 40, 80].map((value, index) => ({
    row: index + 1, column: 1, input: { kind: "value" as const, value }
  })) }
] };
const sheetPart = "xl/worksheets/sheet1.xml";

it("round-trips native and extended icon rules, their shared priority and exact thresholds", async () => {
  const source = createXlsx(sample);
  const xml = strFromU8(unzipSync(source)[sheetPart]!);
  expect(xml).toContain('<iconSet iconSet="5Arrows" showValue="0" reverse="1">');
  expect(xml).toContain('<cfvo type="num" gte="0" val="25"/>');
  expect(xml).toContain('<cfvo type="formula" gte="0" val="$B$5"/>');
  expect(xml).toContain('<x14:iconSet iconSet="3Stars">');
  expect(xml).toContain('<x14:cfvo type="formula" gte="0"><xm:f');
  const opened = openXlsx("Native icons", source);
  const sheet = opened.snapshot.sheets[0]!;
  expect(opened.restrictions).toEqual([]);
  expect(sheet.conditionalFormats?.map(({ predicate }) => predicate)).toEqual(formats.map(({ predicate }) => predicate));
  const book = await openWorkbook(opened.snapshot);
  try {
    const rule = sheet.conditionalFormats![0]!;
    await book.commit(book.prepare({ operationId: "remove-star-rule", baseRevision: 0, commands: [
      { name: "removeConditionalFormat", target: rule.ranges[0]!, params: { id: rule.id } }
    ] }).id);
    const saved = opened.write(book.snapshot());
    expect(strFromU8(unzipSync(saved)[sheetPart]!)).not.toContain("x14:conditionalFormatting");
    expect(openXlsx("Remaining arrows", saved).snapshot.sheets[0]?.conditionalFormats?.map(({ predicate }) => predicate))
      .toEqual([formats[1]!.predicate]);
    await book.undo("restore-star-rule");
    expect(opened.write(book.snapshot())).toEqual(source);
  } finally { await book.close(); }
});

it("preserves unknown custom icons and reads independent supported rule regions", () => {
  const parts = unzipSync(createXlsx(sample));
  parts[sheetPart] = strToU8(strFromU8(parts[sheetPart]!).replace('iconSet="3Stars"', 'iconSet="3Stars" custom="1"'));
  const source = zipSync(parts), imported = openXlsx("Unknown extended icons", source);
  expect(imported.restrictions).toContain("条件格式包含暂未支持的规则或样式");
  expect(imported.appearance.sheets.get(imported.snapshot.sheets[0]!.id)?.conditionalPreviews?.map(rule => rule.kind === "format" && rule.format.predicate))
    .toEqual([formats[1]!.predicate]);
  expect(imported.write(imported.snapshot)).toEqual(source);
});

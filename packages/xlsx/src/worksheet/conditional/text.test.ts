import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookConditionalFormat, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const target = parseWorkbookRange("orders", "A2:A5");
const fills = { background: "#AABBCC", color: "#442266" };
const formats: WorkbookConditionalFormat[] = [
  { id: "prefix", ranges: [target, parseWorkbookRange("orders", "D2:D5")], stopIfTrue: true, style: fills,
    predicate: { kind: "text", operator: "beginsWith", operand: { kind: "formula", formula: "=$B2" } } },
  { id: "bar", ranges: [parseWorkbookRange("orders", "C2:C5")], stopIfTrue: false, style: {},
    predicate: { kind: "dataBar", minimum: { type: "automatic" }, maximum: { type: "number", value: 50 },
      axis: "automatic", gradient: false, showValue: true, color: "#245684" } },
  { id: "contains", ranges: [target], stopIfTrue: false, style: fills,
    predicate: { kind: "text", operator: "contains", operand: { kind: "literal", value: ' PH? "tag" ' } } },
  { id: "not-contains", ranges: [target], stopIfTrue: false, style: fills,
    predicate: { kind: "text", operator: "notContains", operand: { kind: "literal", value: "~?" } } },
  { id: "suffix", ranges: [target], stopIfTrue: false, style: fills,
    predicate: { kind: "text", operator: "endsWith", operand: { kind: "literal", value: "尾" } } }
];
const seed: WorkbookSnapshot = { id: "native-text", name: "Orders", revision: 0, version: 1, sheets: [
  { id: "orders", name: "Orders", conditionalFormats: formats, cells: [
    { row: 1, column: 0, input: { kind: "value", value: "Alpha" } }, { row: 1, column: 1, input: { kind: "value", value: "Al" } }
  ] }
] };
const sheetPart = "xl/worksheets/sheet1.xml";

it("keeps standard text rules and WPS-style computed operands in one native priority order", async () => {
  const source = createXlsx(seed);
  const xml = strFromU8(unzipSync(source)[sheetPart]!);
  expect(xml).toContain('<cfRule type="containsText" operator="containsText" text=" PH? &quot;tag&quot; " dxfId="0" priority="3">');
  expect(xml).toContain('<formula>ISERROR(SEARCH("~?",A2))</formula>');
  expect(xml).toContain('<formula>RIGHT(A2,LEN("尾"))="尾"</formula>');
  expect(xml).toContain('type="beginsWith" operator="beginsWith" priority="1" stopIfTrue="1"');
  expect(xml).toContain("LEFT(A2,LEN($B2))=($B2)");
  const file = openXlsx("Native text", source);
  const sheet = file.snapshot.sheets[0]!;
  expect(file.restrictions).toEqual([]);
  expect(sheet.conditionalFormats?.map(({ predicate }) => predicate)).toEqual(formats.map(({ predicate }) => predicate));
  expect(sheet.conditionalFormats?.[0]?.ranges).toEqual(["A2:A5", "D2:D5"].map(a1 => parseWorkbookRange(sheet.id, a1)));
  const book = await openWorkbook(file.snapshot);
  try {
    const prefix = sheet.conditionalFormats![0]!;
    await book.commit(book.prepare({ operationId: "remove-computed-text", baseRevision: 0, commands: [
      { name: "removeConditionalFormat", target: prefix.ranges[0]!, params: { id: prefix.id } }
    ] }).id);
    const saved = file.write(book.snapshot());
    expect(strFromU8(unzipSync(saved)[sheetPart]!)).not.toContain("LEFT(A2,LEN(");
    expect(openXlsx("Remaining conditions", saved).snapshot.sheets[0]?.conditionalFormats?.map(rule => rule.predicate))
      .toEqual(formats.slice(1).map(rule => rule.predicate));
    await book.undo("restore-computed-text");
    expect(file.write(book.snapshot())).toEqual(source);
  } finally { await book.close(); }
});

it("reads producer expression variants and preserves a mismatched native text condition", () => {
  const parts = unzipSync(createXlsx(seed));
  const native = strFromU8(parts[sheetPart]!);
  parts[sheetPart] = strToU8(native.replace("LEFT(A2,LEN($B2))=($B2)", "LEFT(A2,LEN($B2))=$B2")
    .replace('type="containsText" operator="containsText"', 'type="containsText" operator="between"'));
  const fromProducer = openXlsx("WPS text", zipSync(parts));
  expect(fromProducer.restrictions).toEqual([]);
  expect(fromProducer.snapshot.sheets[0]?.conditionalFormats?.[0]?.predicate).toEqual(formats[0]!.predicate);
  parts[sheetPart] = strToU8(native.replace("LEFT(A2,LEN($B2))=($B2)", "FALSE()"));
  const original = zipSync(parts);
  const unsupported = openXlsx("Source condition", original);
  expect(unsupported.restrictions).toContain("条件格式包含暂未支持的规则或样式");
  expect(unsupported.appearance.sheets.get(unsupported.snapshot.sheets[0]!.id)?.conditionalPreviews?.map(rule => rule.kind === "format" && rule.format.predicate.kind))
    .toEqual(["dataBar"]);
  expect(unsupported.write(unsupported.snapshot)).toEqual(original);
});

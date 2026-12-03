import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookConditionalColorScale, type WorkbookConditionalDataBar, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../../index";

const seed: WorkbookSnapshot = { version: 1, id: "book", name: "Orders", revision: 0, sheets: [
  { id: "orders", name: "Orders", cells: [12, 8, 12, 6].map((value, row) => ({ row, column: 0, input: { kind: "value", value } })),
    conditionalFormats: [
      { id: "high", ranges: [parseWorkbookRange("orders", "A1:A4")], predicate: { kind: "rank", count: 2, bottom: false, percent: false },
        style: { bold: false, background: "#FFF4BE" }, stopIfTrue: true },
      { id: "dupes", ranges: [parseWorkbookRange("orders", "A1:A4"), parseWorkbookRange("orders", "C1:C4")],
        predicate: { kind: "duplicate" }, style: { color: "#812632" }, stopIfTrue: false }
    ] },
  { id: "retained", name: "Retained", cells: [{ row: 0, column: 0, input: { kind: "value", value: "Keep" } }] }
] };
const sheetPart = "xl/worksheets/sheet1.xml";
const untouched = "xl/worksheets/sheet2.xml";

it("writes and reopens native color scales, and preserves unsupported formula thresholds from the source", async () => {
  const basis = seed.sheets[0]!;
  const predicate: WorkbookConditionalColorScale = { kind: "colorScale", stops: [
    { type: "minimum", color: "#203060" }, { type: "percentile", value: 50, color: "#A06070" }, { type: "maximum", color: "#F0E0A0" }
  ] };
  const bytes = createXlsx({ ...seed, sheets: [{ ...basis, conditionalFormats: [{ id: "scale", predicate, style: {},
    stopIfTrue: false, ranges: [parseWorkbookRange(basis.id, "A1:A4"), parseWorkbookRange(basis.id, "C1:C4")] }] }, seed.sheets[1]!] });
  const parts = unzipSync(bytes);
  const native = strFromU8(parts[sheetPart]!);
  expect(native).toContain('<cfRule type="colorScale" priority="1"><colorScale><cfvo type="min"/><cfvo type="percentile" val="50"/><cfvo type="max"/>');
  expect(native).toContain('<color rgb="FF203060"/><color rgb="FFA06070"/><color rgb="FFF0E0A0"/></colorScale>');
  const source = openXlsx("Color scale", bytes);
  expect(source.restrictions).toEqual([]);
  const sheetId = source.snapshot.sheets[0]!.id;
  const book = await openWorkbook(source.snapshot, { appearance: source.appearance });
  try {
    const [original] = book.conditionalFormats(sheetId);
    expect(original).toMatchObject({ predicate, style: {}, ranges: ["A1:A4", "C1:C4"].map(text => parseWorkbookRange(sheetId, text)) });
    const edited = { kind: "colorScale", stops: [{ type: "number", value: 3, color: "#101810" }, { type: "percent", value: 80, color: "#F1F0CF" }] };
    await book.commit(book.prepare({ operationId: "scale-edit", baseRevision: 0, commands: [
      { name: "setConditionalFormat", target: parseWorkbookRange(sheetId, "A1:A4"), params: { id: original!.id, predicate: edited } }
    ] }).id);
    const saved = source.write(book.snapshot());
    expect(unzipSync(saved)[untouched]).toEqual(parts[untouched]);
    expect(openXlsx("Edited scale", saved).snapshot.sheets[0]?.conditionalFormats?.[0]?.predicate).toEqual(edited);
    await book.undo("undo-scale-edit");
    expect(source.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }

  parts[sheetPart] = strToU8(native.replace('<cfvo type="percentile" val="50"/>', '<cfvo type="formula" val="[External.xlsx]Sheet1!$A$1"/>'));
  const formulaSource = zipSync(parts);
  const original = openXlsx("Source-only scale", formulaSource);
  expect(original.restrictions).toContain("条件格式包含暂未支持的规则或样式");
  expect(original.write(original.snapshot)).toEqual(formulaSource);
});

it("round-trips worksheet formula thresholds through base rules and paired data bars", () => {
  const basis = seed.sheets[0]!;
  const scale: WorkbookConditionalColorScale = { kind: "colorScale", stops: [
    { type: "minimum", color: "#203060" }, { type: "formula", formula: "=AVERAGE(A1:A4)", color: "#A06070" },
    { type: "maximum", color: "#F0E0A0" }
  ] };
  const bar: WorkbookConditionalDataBar = { kind: "dataBar", minimum: { type: "automatic" },
    maximum: { type: "formula", formula: "=MAX(A1:A$4)+5" },
    color: "#3869AF", axis: "middle", gradient: false, showValue: false };
  const bytes = createXlsx({ ...seed, sheets: [{ ...basis, conditionalFormats: [scale, bar].map((predicate, index) => ({
    id: ["scale", "bar"][index]!, ranges: [parseWorkbookRange(basis.id, "A1:A4")], predicate, style: {}, stopIfTrue: false
  })) }, seed.sheets[1]!] });
  const native = strFromU8(unzipSync(bytes)[sheetPart]!);
  expect(native).toContain('<cfvo type="formula" val="AVERAGE(A1:A4)"/>');
  expect(native).toContain('<cfvo type="formula" val="MAX(A1:A$4)+5"/>');
  expect(native).toMatch(/<x14:cfvo type="formula"><xm:f\b[^>]*>MAX\(\$A\$1:\$A\$4\)\+5<\/xm:f><\/x14:cfvo>/u);
  const opened = openXlsx("Formula thresholds", bytes);
  expect(opened.restrictions).toEqual([]);
  expect(opened.snapshot.sheets[0]?.conditionalFormats?.map(rule => rule.predicate)).toEqual([scale, bar]);
});

it("keeps prioritized conditional formats native, relocates areas and preserves untouched worksheet bytes", async () => {
  const initial = createXlsx(seed);
  const file = openXlsx("Orders", initial);
  expect(file.restrictions).toEqual([]);
  const sheetId = file.snapshot.sheets[0]!.id;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions });
  try {
    const rules = workbook.conditionalFormats(sheetId);
    expect(rules[0]).toMatchObject({ predicate: { kind: "rank", count: 2 }, stopIfTrue: true, style: { bold: false, background: "#FFF4BE" } });
    expect(rules[1]?.ranges).toHaveLength(2);
    const candidate = workbook.prepare({ operationId: "insert", baseRevision: 0,
      commands: [{ name: "insertRows", target: parseWorkbookRange(sheetId, "A2"), params: {} }] });
    await workbook.commit(candidate.id);
    const output = file.write(workbook.snapshot());
    const parts = unzipSync(output);
    expect(strFromU8(parts[sheetPart]!)).toContain('sqref="A1:A5 C1:C5"');
    expect(strFromU8(parts["xl/styles.xml"]!)).toMatch(/<dxfs count="2">.*<b val="0".*<bgColor rgb="FFFFF4BE"/su);
    expect(parts[untouched]).toEqual(unzipSync(initial)[untouched]);
    const reopened = openXlsx("Changed", output);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.sheets[0]?.conditionalFormats?.[1]?.ranges[1]?.endRow).toBe(4);
    await workbook.undo("undo-insert");
    expect(file.write(workbook.snapshot())).toEqual(initial);
  } finally { await workbook.close(); }
});

it("opens and updates an expression alongside an ordinary rule in native XLSX", async () => {
  const parts = unzipSync(createXlsx(seed));
  parts[sheetPart] = strToU8(strFromU8(parts[sheetPart]!).replace('type="duplicateValues"', 'type="expression"').replace(
    /(<cfRule type="expression"[^>]*?)\/>/u, "$1><formula>$A1&gt;1</formula></cfRule>"
  ));
  const bytes = zipSync(parts);
  const file = openXlsx("Expression", bytes);
  expect(file.restrictions).toEqual([]);
  const sheetId = file.snapshot.sheets[0]!.id;
  expect(file.write(file.snapshot)).toEqual(bytes);
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const previous = book.conditionalFormats(sheetId)[1]!;
    expect(previous).toMatchObject({ predicate: { kind: "formula", formula: "=$A1>1" }, style: { color: "#812632" } });
    const formula = '=AND($A1>=3,C$1<10)';
    await book.commit(book.prepare({ operationId: "formula-edit", baseRevision: book.revision, commands: [
      { name: "setConditionalFormat", target: parseWorkbookRange(sheetId, "C1:C3"), params: { id: previous.id,
        ranges: ["C1:C3", "A1:A2"], predicate: { kind: "formula", formula }, style: previous.style, stopIfTrue: true, position: 1 } }
    ] }).id);
    const output = file.write(book.snapshot());
    const saved = unzipSync(output);
    expect(strFromU8(saved[sheetPart]!)).toContain('sqref="C1:C3 A1:A2"');
    expect(strFromU8(saved[sheetPart]!)).toContain('<formula>AND($A1&gt;=3,C$1&lt;10)</formula>');
    expect(saved[untouched]).toEqual(parts[untouched]);
    const reopened = openXlsx("Edited expression", output);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.sheets[0]?.conditionalFormats?.[0]).toMatchObject({ predicate: { kind: "formula", formula },
      stopIfTrue: true, ranges: [parseWorkbookRange(sheetId, "C1:C3"), parseWorkbookRange(sheetId, "A1:A2")] });
    await book.undo("undo-expression");
    expect(file.write(book.snapshot())).toEqual(bytes);
  } finally { await book.close(); }
});

it("keeps readable source rules outside the precedence of unknown rules", () => {
  const parts = unzipSync(createXlsx(seed));
  const rules = [
    '<conditionalFormatting sqref="B1:B3"><cfRule type="expression" dxfId="0" priority="8" stopIfTrue="1"><formula>WEBSERVICE(A1)</formula></cfRule></conditionalFormatting>',
    '<conditionalFormatting sqref="A1:B3"><cfRule type="expression" dxfId="1" priority="9"><formula>MOD(ROW(),2)=1</formula></cfRule></conditionalFormatting>',
    '<conditionalFormatting sqref="A1:A3"><cfRule type="duplicateValues" dxfId="1" priority="10"/></conditionalFormatting>',
    '<conditionalFormatting sqref="C1:C3"><cfRule type="cellIs" dxfId="1" priority="11" operator="equal"><formula>""</formula></cfRule></conditionalFormatting>'
  ];
  parts[sheetPart] = strToU8(strFromU8(parts[sheetPart]!).replace(/<conditionalFormatting\b[^]*?<\/conditionalFormatting>/gu, "")
    .replace("</worksheet>", rules.reverse().join("") + "</worksheet>"));
  const bytes = zipSync(parts);
  const file = openXlsx("Restricted", bytes);
  const first = file.snapshot.sheets[0]!;
  expect(file.restrictions).toContain("条件格式包含暂未支持的规则或样式");
  expect(file.appearance.sheets.get(first.id)?.conditionalPreviews).toMatchObject([
    { id: "rule-11", kind: "formula", formula: '=OR(ISBLANK(C1),AND(ISTEXT(C1),C1=""))' }
  ]);
  expect(file.write(file.snapshot)).toEqual(bytes);
  expect(() => file.write({ ...file.snapshot, sheets: [{ ...first, cells: [] }, file.snapshot.sheets[1]!] })).toThrow("原文件仅可原样下载");
});

it("projects local mixed references, differential borders and fixed numeric bars", () => {
  const parts = unzipSync(createXlsx(seed));
  const workbookPart = "xl/workbook.xml";
  const stylesPart = "xl/styles.xml";
  parts[workbookPart] = strToU8(strFromU8(parts[workbookPart]!).replace("</workbook>",
    '<definedNames><definedName name="row_amount" localSheetId="0">Orders!$A1</definedName></definedNames></workbook>'));
  parts[stylesPart] = strToU8(strFromU8(parts[stylesPart]!).replace('<dxfs count="2">', '<dxfs count="3">').replace("</dxfs>",
    '<dxf><border><left style="thin"><color rgb="FFC00000"/></left><right/><vertical/></border></dxf></dxfs>'));
  parts[sheetPart] = strToU8(strFromU8(parts[sheetPart]!).replace("</worksheet>", [
    '<conditionalFormatting sqref="B3:C4"><cfRule type="expression" dxfId="2" priority="3"><formula>row_amount&gt;B$1</formula></cfRule></conditionalFormatting>',
    '<conditionalFormatting sqref="D2:D5"><cfRule type="dataBar" priority="5"><dataBar minLength="0" maxLength="100" showValue="0"><cfvo type="num" val="0"/><cfvo type="num" val="1"/><color rgb="FF123456"/></dataBar></cfRule></conditionalFormatting>',
    "</worksheet>"
  ].join("")));
  const file = openXlsx("Tasks", zipSync(parts));
  const sheet = file.snapshot.sheets[0]!;
  expect(file.appearance.sheets.get(sheet.id)?.conditionalPreviews?.slice(-2)).toMatchObject([
    { kind: "formula", formula: "=$A3>B$1", clearBorders: ["right"], style: { borders: { left: { color: "#C00000", stroke: "thin" } } } },
    { kind: "format", format: { predicate: { kind: "dataBar", minimum: { type: "number", value: 0 }, maximum: { type: "number", value: 1 },
      color: "#123456", gradient: true, showValue: false } } }
  ]);
});

it("keeps enhanced data bars editable, relocates their ranges and removes deleted companion records", async () => {
  const base = seed.sheets[0]!;
  const bar: WorkbookConditionalDataBar = { kind: "dataBar", minimum: { type: "automatic" }, maximum: { type: "percentile", value: 90 },
    axis: "middle", gradient: false, showValue: false, color: "#3869AF", negativeColor: "#C84752" };
  const initial = createXlsx({ ...seed, sheets: [{ ...base, conditionalFormats: [
    { id: "bar", ranges: [parseWorkbookRange("orders", "A1:A4"), parseWorkbookRange("orders", "C1:C4")], predicate: bar, style: {}, stopIfTrue: false },
    ...base.conditionalFormats!
  ] }, seed.sheets[1]!] });
  const input = unzipSync(initial);
  const native = strFromU8(input[sheetPart]!);
  expect(native).toContain('<dataBar minLength="10" maxLength="90" showValue="0">');
  expect(native).toContain('<x14:cfvo type="autoMin"/>');
  expect(native).toMatch(/<x14:dataBar minLength="0" maxLength="100" showValue="0" gradient="0" axisPosition="middle"/u);
  expect(native).toMatch(/<x14:negativeFillColor rgb="FFC84752"/u);
  const file = openXlsx("Editable bars", initial);
  expect(file.restrictions).toEqual([]);
  expect(file.axisRestrictions.size).toBe(0);
  const id = file.snapshot.sheets[0]!.id;
  const book = await openWorkbook(file.snapshot, { appearance: file.appearance, axisRestrictions: file.axisRestrictions });
  try {
    expect(book.conditionalFormats(id)[0]?.predicate).toEqual(bar);
    const target = parseWorkbookRange(id, "A2");
    const shifted = book.prepare({ operationId: "shift-bars", baseRevision: book.revision,
      commands: [{ name: "insertRows", target, params: {} }] });
    await book.commit(shifted.id);
    const saved = file.write(book.snapshot());
    const reread = openXlsx("Moved bars", saved);
    expect(reread.restrictions).toEqual([]);
    expect(reread.snapshot.sheets[0]?.conditionalFormats?.[0]).toMatchObject({ predicate: bar, ranges: [
      parseWorkbookRange(id, "A1:A5"), parseWorkbookRange(id, "C1:C5")
    ] });
    expect(unzipSync(saved)[untouched]).toEqual(input[untouched]);
    const remove = book.prepare({ operationId: "remove-bars", baseRevision: book.revision, commands: [
      { name: "removeConditionalFormat", target, params: { id: book.conditionalFormats(id)[0]!.id } }
    ] });
    await book.commit(remove.id);
    const cleared = file.write(book.snapshot());
    expect(strFromU8(unzipSync(cleared)[sheetPart]!)).not.toMatch(/conditionalFormattings|dataBar/u);
    expect(openXlsx("Cleared", cleared).restrictions).toEqual([]);
  } finally { await book.close(); }
});

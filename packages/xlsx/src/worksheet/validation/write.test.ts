import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const seed: WorkbookSnapshot = {
  id: "file", name: "Validation", version: 1, revision: 0, dateSystem: "1904",
  sheets: [{ id: "one", name: "Rules", cells: [
    { row: 0, column: 2, input: { kind: "value", value: "001" } },
    { row: 1, column: 2, input: { kind: "value", value: "Paid" } }
  ] }, { id: "two", name: "Other", cells: [] }]
};
const sheetPart = "xl/worksheets/sheet1.xml";
const otherPart = "xl/worksheets/sheet2.xml";

it("writes native validation with editable dropdowns, numeric conditions and cell prompts", async () => {
  const original = createXlsx(seed);
  const source = openXlsx("Validation", original);
  const book = await openWorkbook(source.snapshot);
  try {
    const sheetId = book.worksheets()[0]!.id;
    const range = (a1: string) => parseWorkbookRange(sheetId, a1);
    const edit = book.prepare({ operationId: "set-rules", baseRevision: 0, commands: [
      { name: "setDataValidation", target: range("A2:A11"), params: { type: "list", source: { kind: "range", a1: "C1:C2" },
        allowBlank: true, prompt: { title: "Status", message: "Pick a status." }, alert: { level: "stop" } } },
      { name: "setDataValidation", target: range("B2:B11"), params: { type: "date", operator: "between", first: 10, second: 40,
        alert: { level: "information", title: "Date", enabled: false } } },
      { name: "setDataValidation", target: range("E2"), params: { type: "list", source: { kind: "options", values: ["A & B", "001"] },
        dropdown: false } }
    ] });
    await book.commit(edit.id);
    const written = source.write(book.snapshot());
    const xml = unzipSync(written);
    expect(strFromU8(xml[sheetPart]!)).toContain("<formula1>$C$1:$C$2</formula1>");
    expect(strFromU8(xml[sheetPart]!)).toContain('showDropDown="1"');
    expect(strFromU8(xml[sheetPart]!)).toContain('<formula1>"A &amp; B,001"</formula1>');
    expect(xml[otherPart]).toEqual(unzipSync(original)[otherPart]);
    const reopened = openXlsx("Validation", written);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.axisRestrictions.has(sheetId)).toBe(false);
    expect(reopened.snapshot.dateSystem).toBe("1904");
    expect(reopened.snapshot.sheets[0]!.validations).toEqual(book.dataValidations(sheetId));
    expect(reopened.write(reopened.snapshot)).toEqual(written);
    await book.undo("undo-rules");
    expect(source.write(book.snapshot())).toEqual(original);
  } finally { await book.close(); }
});

it("keeps a mixed worksheet readable and preserves the file when a validation formula is unsupported", () => {
  const archive = unzipSync(createXlsx(seed));
  const xml = strFromU8(archive[sheetPart]!);
  archive[sheetPart] = strToU8(xml.replace("</worksheet>", '<dataValidations count="2"><dataValidation type="list" sqref="A1 A3:A4"><formula1>"One,Two"</formula1></dataValidation><dataValidation type="custom" sqref="B1"><formula1>ISNUMBER([1]Other!A1)</formula1></dataValidation></dataValidations></worksheet>'));
  const original = zipSync(archive);
  const file = openXlsx("Mixed", original);
  expect(file.restrictions).toContain("数据有效性包含暂未支持的规则");
  expect(file.snapshot.sheets[0]!.validations).toHaveLength(2);
  expect(file.write(file.snapshot)).toEqual(original);
});

it("rebases imported custom validation in disjoint areas and saves the standard rule", async () => {
  const archive = unzipSync(createXlsx(seed)), source = strFromU8(archive[sheetPart]!);
  const native = '<dataValidations count="1"><dataValidation type="custom" showErrorMessage="1" sqref="E3:E4 C2">'
    + '<formula1>AND(E3&gt;$C3,COUNTIF($E$3:$E$10,E3)=1)</formula1></dataValidation></dataValidations>';
  const office2010 = '<extLst><ext uri="{CCE6A557-97BC-4B89-ADB6-D9C93CAAB3DF}"><x14:dataValidations xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main" xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main" count="1">'
    + '<x14:dataValidation type="custom" allowBlank="1" showErrorMessage="1"><x14:formula1><xm:f>F3&gt;=E3</xm:f></x14:formula1><xm:sqref>F3:F9</xm:sqref></x14:dataValidation></x14:dataValidations></ext></extLst>';
  archive[sheetPart] = strToU8(source.replace("</worksheet>", native + office2010 + "</worksheet>"));
  const bytes = zipSync(archive), file = openXlsx("Custom", bytes);
  expect(file.restrictions).toEqual([]);
  const book = await openWorkbook(file.snapshot);
  const sheetId = book.worksheets()[0]!.id;
  try {
    expect(book.validationAt({ sheetId, row: 1, column: 2 })?.rule.definition).toMatchObject({
      type: "custom", formula: "=AND(C2>$C2,COUNTIF($E$3:$E$10,C2)=1)"
    });
    expect(book.validationAt({ sheetId, row: 2, column: 5 })?.rule.definition).toMatchObject({
      type: "custom", formula: "=F3>=E3", allowBlank: true
    });
    await book.commit(book.prepare({ operationId: "clear-custom", baseRevision: book.revision, commands: [
      { name: "clearDataValidation", target: parseWorkbookRange(sheetId, "E3"), params: {} }
    ] }).id);
    const saved = file.write(book.snapshot()), xml = strFromU8(unzipSync(saved)[sheetPart]!);
    expect(xml).not.toContain("x14:dataValidation");
    expect(xml).toContain('<dataValidation type="custom" sqref="E4"');
    expect(xml).toContain("<formula1>AND(E4&gt;$C4,COUNTIF($E$3:$E$10,E4)=1)</formula1>");
    const reopened = openXlsx("Custom", saved);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.sheets[0]?.validations).toEqual(book.dataValidations(sheetId));
  } finally { await book.close(); }
});

it("round-trips a native relative list and rebases disjoint targets when writing split rules", async () => {
  const archive = unzipSync(createXlsx(seed)), sourceXml = strFromU8(archive[sheetPart]!);
  const native = '<dataValidations count="1"><dataValidation type="list" showErrorMessage="1" sqref="E1:E2 G2">'
    + '<formula1>$C1</formula1></dataValidation></dataValidations>';
  archive[sheetPart] = strToU8(sourceXml.replace("</worksheet>", native + "</worksheet>"));
  const original = zipSync(archive), source = openXlsx("Relative", original);
  expect(source.restrictions).toEqual([]);
  expect(source.write(source.snapshot)).toEqual(original);
  const book = await openWorkbook(source.snapshot);
  const sheetId = book.worksheets()[0]!.id;
  try {
    expect(book.validationAt({ sheetId, row: 0, column: 4 })?.options).toEqual(["001"]);
    expect(book.validationAt({ sheetId, row: 1, column: 4 })?.options).toEqual(["Paid"]);
    expect(book.validationAt({ sheetId, row: 1, column: 6 })?.rule.definition).toMatchObject({
      type: "list", source: { kind: "range", relative: true, a1: "$C2" }
    });
    await book.commit(book.prepare({ operationId: "clear-first-relative-cell", baseRevision: book.revision, commands: [
      { name: "clearDataValidation", target: parseWorkbookRange(sheetId, "E1"), params: {} }
    ] }).id);
    const written = source.write(book.snapshot()), xml = strFromU8(unzipSync(written)[sheetPart]!);
    expect(xml).toContain('sqref="E2"');
    expect(xml.match(/<formula1>\$C2<\/formula1>/gu)).toHaveLength(2);
    expect(openXlsx("Relative", written).snapshot.sheets[0]?.validations).toEqual(book.dataValidations(sheetId));
  } finally { await book.close(); }
});

it("writes cross-sheet list formulas with the current sheet name and retains named scope", async () => {
  const original = createXlsx({ ...seed, sheets: [
    { ...seed.sheets[0]!, validations: [
      { range: parseWorkbookRange("one", "B2"), definition: { type: "list", source: { kind: "range", sheetId: "two", a1: "C1:C2" } } },
      { range: parseWorkbookRange("one", "B3"), definition: { type: "list", source: { kind: "name", name: "Status", scopeSheetId: "two" } } }
    ] },
    { ...seed.sheets[1]!, name: "O'Brien Values", cells: seed.sheets[0]!.cells }
  ], definedNames: [{ id: "status", name: "Status", scopeSheetId: "two", target: { kind: "range", range: parseWorkbookRange("two", "C1:C2") } }] });
  const archive = unzipSync(original), workbookPart = "xl/workbook.xml";
  archive[workbookPart] = strToU8(strFromU8(archive[workbookPart]!).replace('<definedName name="Status"', '<definedName function="false" vbProcedure="false" name="Status"'));
  const input = openXlsx("Validation", zipSync(archive));
  expect(input.restrictions).toEqual([]);
  const book = await openWorkbook(input.snapshot);
  const [first, second] = book.worksheets();
  const read = (row: number) => book.validationAt({ sheetId: first!.id, row, column: 1 })?.options;
  try {
    expect(read(1)).toEqual(["001", "Paid"]);
    expect(read(2)).toEqual(["001", "Paid"]);
    await book.commit(book.prepare({ operationId: "rename-source", baseRevision: book.revision, commands: [
      { name: "renameWorksheet", target: parseWorkbookRange(second!.id, "A1"), params: { name: "Options" } }
    ] }).id);
    const written = input.write(book.snapshot());
    const xml = strFromU8(unzipSync(written)[sheetPart]!);
    expect(xml).toContain("<formula1>Options!$C$1:$C$2</formula1>");
    expect(xml).toContain("<formula1>Options!Status</formula1>");
    const reopened = openXlsx("Validation", written);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.write(reopened.snapshot)).toEqual(written);
  } finally { await book.close(); }
});

it("imports an Office 2010 list alongside ordinary rules and preserves its original until edited", async () => {
  const archive = unzipSync(createXlsx({ ...seed, sheets: [seed.sheets[0]!, { ...seed.sheets[1]!, cells: seed.sheets[0]!.cells }] }));
  const sourceXml = strFromU8(archive[sheetPart]!);
  const ordinary = '<dataValidations count="1"><dataValidation type="list" sqref="A1"><formula1>"One,Two"</formula1></dataValidation></dataValidations>';
  const extended = '<extLst><ext uri="{CCE6A557-97BC-4B89-ADB6-D9C93CAAB3DF}"><x14:dataValidations xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main" xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main" count="1">'
    + '<x14:dataValidation type="list" allowBlank="1" showErrorMessage="1"><x14:formula1><xm:f>Other!$C$1:$C$2</xm:f></x14:formula1><xm:sqref>B2:B3</xm:sqref></x14:dataValidation></x14:dataValidations></ext></extLst>';
  archive[sheetPart] = strToU8(sourceXml.replace("</worksheet>", ordinary + extended + "</worksheet>"));
  const original = zipSync(archive);
  const input = openXlsx("Extended", original);
  expect(input.restrictions).toEqual([]);
  expect(input.write(input.snapshot)).toEqual(original);
  const book = await openWorkbook(input.snapshot);
  const sheetId = book.worksheets()[0]!.id;
  try {
    expect(book.validationAt({ sheetId, row: 2, column: 1 })?.options).toEqual(["001", "Paid"]);
    await book.commit(book.prepare({ operationId: "clear-extended-list", baseRevision: book.revision, commands: [
      { name: "clearDataValidation", target: parseWorkbookRange(sheetId, "B3"), params: {} }
    ] }).id);
    const bytes = input.write(book.snapshot());
    const xml = strFromU8(unzipSync(bytes)[sheetPart]!);
    expect(xml).not.toContain("x14:dataValidation");
    expect(xml).toContain("<formula1>Other!$C$1:$C$2</formula1>");
    const reopened = openXlsx("Extended", bytes);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.sheets[0]?.validations?.map(rule => rule.range)).toEqual([parseWorkbookRange(sheetId, "A1"), parseWorkbookRange(sheetId, "B2")]);
  } finally { await book.close(); }
  archive[sheetPart] = strToU8(sourceXml.replace("</worksheet>", ordinary + extended.replace("Other!$C$1:$C$2", "[1]Other!$C$1:$C$2") + "</worksheet>"));
  const unsupported = zipSync(archive), retained = openXlsx("External source", unsupported);
  expect(retained.restrictions.length).toBeGreaterThan(0);
  expect(retained.snapshot.sheets[0]?.validations).toHaveLength(1);
  expect(retained.write(retained.snapshot)).toEqual(unsupported);
});

it("writes relocated validation targets and a deleted list source through an ordinary worksheet edit", async () => {
  const scope = parseWorkbookRange("one", "E2:E4");
  const input = createXlsx({ ...seed, sheets: [{ ...seed.sheets[0]!, validations: [
    { range: scope, definition: { type: "list", source: { kind: "range", a1: "C1:C2" } } }
  ] }, seed.sheets[1]!] });
  const original = openXlsx("Validation", input);
  const book = await openWorkbook(original.snapshot, { axisRestrictions: original.axisRestrictions });
  try {
    const sheetId = book.worksheets()[0]!.id;
    const edit = book.prepare({ operationId: "delete-source", baseRevision: 0, commands: [
      { name: "deleteColumns", target: parseWorkbookRange(sheetId, "C1"), params: {} }
    ] });
    await book.commit(edit.id);
    const written = original.write(book.snapshot());
    const rebuilt = openXlsx("Validation", written);
    const parsed = rebuilt.snapshot.sheets[0]!.validations;
    expect(parsed).toEqual([{ range: parseWorkbookRange(sheetId, "D2:D4"),
      definition: { type: "list", source: { kind: "broken" } } }]);
    expect(rebuilt.restrictions).toEqual([]);
    await book.undo("restore-source");
    expect(original.write(book.snapshot())).toEqual(input);
  } finally { await book.close(); }
});

it("keeps standard lists and matches multi-selection metadata by range and source", async () => {
  const standard = openXlsx("Lists", createXlsx(seed));
  const book = await openWorkbook(standard.snapshot);
  try {
    const sheet = book.worksheets()[0]!.id;
    const target = parseWorkbookRange(sheet, "E2:E3");
    const source = { kind: "options", values: ["Pending & short", "Paid"] };
    await book.commit(book.prepare({ operationId: "list-options", baseRevision: book.revision, commands: [
      { name: "setDataValidation", target, params: { type: "list", source, multiple: true, optionColors: [null, "#196747"], alert: { level: "stop" } } },
      { name: "setCells", target: parseWorkbookRange(sheet, "E2"), params: { cells: [[{ kind: "value", value: "Paid,Pending & short" }]] } }
    ] }).id);
    const file = standard.write(book.snapshot());
    const reopened = openXlsx("Lists", file);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.sheets[0]!.validations).toEqual(book.dataValidations(sheet));
    expect(reopened.snapshot.sheets[0]!.cells.find(cell => cell.column === 4)?.input).toEqual({ kind: "value", value: "Paid,Pending & short" });
    const parts = unzipSync(file);
    const native = strFromU8(parts[sheetPart]!);
    expect(native).toContain('<dataValidation type="list" sqref="E2:E3"');
    expect(native).toContain('<formula1>"Pending &amp; short,Paid"</formula1>');
    // A producer changed the list source while retaining a previous extension.
    parts[sheetPart] = strToU8(native.replace('<formula1>"Pending &amp; short,Paid"</formula1>', '<formula1>"Open,Closed"</formula1>'));
    const stale = zipSync(parts);
    const mismatch = openXlsx("Stale extension", stale);
    expect(mismatch.restrictions).toContain("数据有效性包含暂未支持的规则");
    expect(mismatch.snapshot.sheets[0]!.validations?.[0]?.definition).toMatchObject({ source: { kind: "options", values: ["Open", "Closed"] } });
    expect(mismatch.snapshot.sheets[0]!.validations?.[0]?.definition).not.toHaveProperty("multiple");
    expect(mismatch.write(mismatch.snapshot)).toEqual(stale);

    await book.commit(book.prepare({ operationId: "clear-list-options", baseRevision: book.revision, commands: [
      { name: "clearDataValidation", target, params: {} }
    ] }).id);
    const cleared = openXlsx("Cleared", reopened.write(book.snapshot()));
    expect(cleared.snapshot.sheets[0]!.validations ?? []).toEqual([]);
    expect(cleared.snapshot.sheets[0]!.cells.find(cell => cell.column === 4)?.input).toMatchObject({ value: "Paid,Pending & short" });
  } finally { await book.close(); }
});

it("reads only the matched WPS vendor list settings and preserves its original package", () => {
  const parts = unzipSync(createXlsx(seed));
  const id = "{512497dc-6bce-4be0-b9b3-4b5314b44ca6}";
  const input = '<dataValidations count="1"><dataValidation type="list" id="' + id
    + '" sqref="E2" showErrorMessage="1"><formula1>"Alpha,Beta"</formula1></dataValidation></dataValidations>';
  parts[sheetPart] = strToU8(strFromU8(parts[sheetPart]!).replace("</worksheet>", input + "</worksheet>"));
  const relPath = "xl/_rels/workbook.xml.rels";
  parts[relPath] = strToU8(strFromU8(parts[relPath]!).replace("</Relationships>",
    '<Relationship Id="vendorLists" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml" Target="../customXml/dropdown.xml"/></Relationships>'));
  parts["customXml/dropdown.xml"] = strToU8('<dvExts xmlns="http://www.wps.cn/et/2023/dataValidationExt"'
    + ' xmlns:s="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dvExt uuid="' + id
    + '"><list multiSupport="1" colorSupport="1"><item index="0"><color s:rgb="FF5081C2"/></item></list></dvExt></dvExts>');
  const bytes = zipSync(parts), xlsx = openXlsx("WPS Dropdown", bytes);
  expect(xlsx.snapshot.sheets[0]!.validations?.[0]?.definition).toMatchObject({ type: "list", multiple: true, optionColors: ["#5081C2"] });
  expect(xlsx.restrictions).toEqual(["专用工作簿部件"]);
  expect(xlsx.write(xlsx.snapshot)).toEqual(bytes);
});

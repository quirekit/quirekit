import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../index";
import { relationshipNs, spreadNs } from "../opc/xml";

it("reads native shared string runs and exports native inline runs without losing whitespace", () => {
  const parts = unzipSync(createXlsx({
    version: 1, revision: 0, id: "work", name: "文字", sheets: [{ id: "sheet", name: "文字", cells: [] }]
  }));
  const relationships = "xl/_rels/workbook.xml.rels";
  parts[relationships] = strToU8(strFromU8(parts[relationships]!).replace("</Relationships>",
    `<Relationship Id="rich" Type="${relationshipNs}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`));
  parts["xl/sharedStrings.xml"] = strToU8(`<sst xmlns="${spreadNs}"><si><r><rPr><color rgb="FF2563EB"/><b/></rPr><t>餐</t></r>
    <r><t xml:space="preserve"> 饮</t></r><r><rPr><rFont val="Arial"/><u val="none"/><sz val="14"/></rPr><t>美食</t></r></si></sst>`);
  const worksheet = "xl/worksheets/sheet1.xml";
  parts[worksheet] = strToU8(`<worksheet xmlns="${spreadNs}"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row></sheetData></worksheet>`);
  const file = openXlsx("原文", zipSync(parts));
  expect(file.restrictions).toEqual([]);
  const expected = { kind: "value", value: "餐 饮美食", textRuns: [
    { start: 0, end: 1, style: { color: "#2563EB", bold: true } },
    { start: 3, end: 5, style: { fontFamily: "Arial", fontSize: 14, underline: false } }
  ] };
  expect(file.snapshot.sheets[0]?.cells[0]?.input).toEqual(expected);
  const exported = createXlsx(file.snapshot);
  const markup = strFromU8(unzipSync(exported)[worksheet]!);
  expect(markup).toContain("inlineStr");
  expect(markup).toContain("<rPr>");
  expect(markup).toContain('xml:space="preserve"> 饮');
  expect(openXlsx("往返", exported).snapshot.sheets[0]?.cells[0]?.input).toEqual(expected);
});

it("persists a character-only style change when saving back to the opened XLSX", () => {
  const input = { kind: "value", value: "餐饮美食" } as const;
  const original = openXlsx("示例", createXlsx({
    version: 1, revision: 0, id: "work", name: "示例", sheets: [{ id: "sheet", name: "文字", cells: [{ row: 0, column: 0, input }] }]
  }));
  const sheet = original.snapshot.sheets[0]!;
  const styled = { ...input, textRuns: [{ start: 1, end: 3, style: { color: "#EC7629" } }] };
  const saved = original.write({ ...original.snapshot, sheets: [{ ...sheet, cells: [{ row: 0, column: 0, input: styled }] }] });
  expect(openXlsx("重开", saved).snapshot.sheets[0]?.cells[0]?.input).toEqual(styled);
});

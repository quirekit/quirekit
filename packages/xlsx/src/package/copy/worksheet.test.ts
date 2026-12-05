import { parseWorkbookRange } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx } from "../../create";
import { editPartRelationships } from "../../opc/relationships";
import { relationshipNs, spreadNs } from "../../opc/xml";
import { openXlsx } from "../read";
import { copyXlsxWorksheet } from "./worksheet";

it("copies a native worksheet at its original coordinates and isolates omitted-sheet data", () => {
  const book = "xl/workbook.xml";
  const tab = "xl/worksheets/sheet2.xml";
  const source = createXlsx({ version: 1, revision: 0, id: "source", name: "原簿", dateSystem: "1904", sheets: [
    { id: "private", name: "Backup", visibility: "hidden", cells: [{ row: 0, column: 0, input: { kind: "value", value: 22 } }] },
    { id: "orders", name: "Orders", tabColor: "#08745A", cells: [
      { row: 2, column: 1, input: { kind: "value", value: "0012" } },
      { row: 2, column: 2, input: { kind: "formula", formula: "=VALUE(B3)*2" } },
      { row: 2, column: 3, input: { kind: "formula", formula: "=Backup!A1+1" } },
      { row: 2, column: 4, input: { kind: "formula", formula: "=LocalTotal+1" } }
    ], formats: [{ row: 2, column: 1, format: { bold: true, background: "#B9E3CF" } }] }
  ], definedNames: [
    { id: "local", name: "LocalTotal", scopeSheetId: "orders", target: { kind: "value", value: 8 } },
    { id: "omitted-secret", name: "OmittedConstant", target: { kind: "value", value: "PRIVATE_NAME" } }
  ] }, { result: ({ column }) => ({ status: "value", value: column === 2 ? 24 : column === 3 ? 23 : 9 }) });
  const parts = unzipSync(source);
  parts[tab] = strToU8(strFromU8(parts[tab]!).replace(/<c r="B3"[^>]*>[\s\S]*?<\/c>/u, '<c r="B3" s="1" t="s"><v>1</v></c>')
    .replace("</sheetData>", '</sheetData><sheetProtection sheet="1"/>'));
  parts["xl/sharedStrings.xml"] = strToU8(`<sst xmlns="${spreadNs}" count="2" uniqueCount="2"><si><t>PRIVATE_STRING</t></si><si><t>0012</t></si></sst>`);
  parts["[Content_Types].xml"] = strToU8(strFromU8(parts["[Content_Types].xml"]!)
    .replace("</Types>", '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>'));
  const rels = editPartRelationships(parts, book);
  rels.add(relationshipNs + "/sharedStrings", "sharedStrings.xml");
  rels.write();

  const output = copyXlsxWorksheet(zipSync(parts), "Orders");
  const copied = unzipSync(output);
  expect(copied["xl/worksheets/sheet1.xml"]).toBeUndefined();
  expect(strFromU8(copied["xl/sharedStrings.xml"]!)).toContain("<t>0012</t>");
  expect(strFromU8(copied["xl/sharedStrings.xml"]!)).not.toContain("PRIVATE_STRING");
  expect(strFromU8(copied[book]!)).not.toContain("PRIVATE_NAME");
  expect(strFromU8(copied[book]!)).toContain('localSheetId="0"');
  expect(strFromU8(copied[tab]!)).toContain('<sheetProtection sheet="1"/>');
  const snapshot = openXlsx("副本", output).snapshot;
  expect(snapshot.dateSystem).toBe("1904");
  expect(snapshot.sheets).toHaveLength(1);
  expect(snapshot.sheets[0]).toMatchObject({ name: "Orders", tabColor: "#08745A", cells: [
    { row: 2, column: 1, input: { kind: "value", value: "0012" } },
    { row: 2, column: 2, input: { kind: "formula", formula: "=VALUE(B3)*2" } },
    { row: 2, column: 3, input: { kind: "value", value: 23 } },
    { row: 2, column: 4, input: { kind: "formula", formula: "=LocalTotal+1" } }
  ] });
});

it("reports the source cell when an omitted dependency lacks a saved formula result", () => {
  const source = createXlsx({ version: 1, revision: 0, id: "report", name: "原簿", sheets: [
    { id: "base", name: "Data", cells: [] },
    { id: "target", name: "Report", cells: [{ row: 0, column: 0, input: { kind: "formula", formula: "=Data!B1" } }] }
  ] });
  expect(() => copyXlsxWorksheet(source, "Report")).toThrow(/Report.*A1.*计算结果/u);
});

it("retains the native checkbox style graph and boolean value", () => {
  const source = createXlsx({ version: 1, revision: 0, id: "source", name: "台账", sheets: [
    { id: "base", name: "Data", cells: [] },
    { id: "chosen", name: "Checklist", checkboxes: [parseWorkbookRange("chosen", "B2:B10")],
      cells: [{ row: 1, column: 1, input: { kind: "value", value: true } }] }
  ] });
  const sheet = openXlsx("副本", copyXlsxWorksheet(source, "Checklist")).snapshot.sheets[0]!;
  expect(sheet.checkboxes).toEqual([parseWorkbookRange(sheet.id, "B2:B10")]);
  expect(sheet.cells).toEqual([{ row: 1, column: 1, input: { kind: "value", value: true } }]);
});

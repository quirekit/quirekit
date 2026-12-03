import { parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../../index";

const sheetPath = "xl/worksheets/sheet1.xml";
const workbookPath = "xl/workbook.xml";
const base: WorkbookSnapshot = { version: 1, id: "shared", name: "Shared formulas", revision: 0, sheets: [
  { id: "orders", name: "Orders", cells: [] }, { id: "next", name: "Next Data", cells: [] }
] };

/** @param rows - Native row records containing shared and independent formulas.
 * @param manual - Source calculation mode. @param names - Optional native defined name record.
 * @returns An XLSX fixture with the supplied native worksheet representation. */
function sharedFile(rows: string, manual = false, names = ""): Uint8Array {
  const parts = unzipSync(createXlsx(base));
  parts[sheetPath] = strToU8(strFromU8(parts[sheetPath]!).replace(/<sheetData(?:\/>|>[\s\S]*?<\/sheetData>)/u, "<sheetData>" + rows + "</sheetData>"));
  if (manual || names) {
    const workbook = strFromU8(parts[workbookPath]!).replace(
      /<calcPr[^>]*\/>/u, (names && "<definedNames>" + names + "</definedNames>") + (manual ? '<calcPr calcMode="manual"/>' : "<calcPr/>")
    );
    parts[workbookPath] = strToU8(workbook);
  }
  return zipSync(parts);
}

/** @param file - Opened test workbook. @param a1 - Stored point to inspect. @returns The cell's authored input. */
function inputAt(file: ReturnType<typeof openXlsx>, a1: string) {
  const sheet = file.snapshot.sheets[0]!;
  const { startRow, startColumn } = parseWorkbookRange(sheet.id, a1);
  return sheet.cells.find(({ row, column }) => row === startRow && column === startColumn)?.input;
}

it("expands native shared formulas from the master and writes individually authored members and caches", () => {
  const master = 'IF(B2="A1",$B2+D$1+SUM(2:3,A:C)+LOG10($A$1),\'Next Data\'!B2)';
  const bytes = sharedFile('<row r="3"><c r="D3"><f>B3*10</f><v>70</v></c><c r="E3"><f t="shared" si="0"/><v>7</v></c></row>'
    + '<row r="2"><c r="D2"><f t="shared" si="0" ref="D2:E3">' + master + '</f><v>2</v></c>'
    + '<c r="E2"><f t="shared" si="0">999</f><v>3</v></c></row>');
  const file = openXlsx("Orders", bytes);
  expect(file.restrictions).toEqual([]);
  expect(inputAt(file, "D2")).toEqual({ kind: "formula", formula: "=" + master });
  expect(inputAt(file, "E2")).toEqual({ kind: "formula",
    formula: '=IF(C2="A1",$B2+E$1+SUM(2:3,B:D)+LOG10($A$1),\'Next Data\'!C2)' });
  expect(inputAt(file, "D3")).toEqual({ kind: "formula", formula: "=B3*10" });
  expect(inputAt(file, "E3")).toEqual({ kind: "formula",
    formula: '=IF(C3="A1",$B3+E$1+SUM(3:4,B:D)+LOG10($A$1),\'Next Data\'!C3)' });
  expect(file.write(file.snapshot)).toEqual(bytes);

  const [sheet, next] = file.snapshot.sheets;
  const formatted = file.write({ ...file.snapshot, revision: 1, sheets: [
    { ...sheet!, formats: [{ row: 1, column: 3, format: { bold: true } }] }, next!
  ] });
  expect(strFromU8(unzipSync(formatted)[sheetPath]!)).toContain('t="shared" si="0"');

  const changed = file.write({ ...file.snapshot, revision: 1, sheets: [
    { ...sheet!, cells: sheet!.cells.map(cell => cell.row === 1 && cell.column === 3
      ? { ...cell, input: { kind: "value", value: 8 } } : cell) }, next!
  ] }, { result: () => ({ status: "value", value: 21 }) });
  const xml = strFromU8(unzipSync(changed)[sheetPath]!);
  expect(xml).not.toContain('t="shared"');
  expect(xml).toContain("<v>21</v>");
  const reopened = openXlsx("Reopened", changed);
  expect(reopened.restrictions).toEqual([]);
  expect(inputAt(reopened, "D2")).toEqual({ kind: "value", value: 8 });
  expect(inputAt(reopened, "E3")).toEqual(inputAt(file, "E3"));
});

it("retains each native shared formula's manual calculation cache", () => {
  const bytes = sharedFile('<row r="2"><c r="B2"><f t="shared" si="4" ref="B2:B3">A2*2</f><v>12</v></c></row>'
    + '<row r="3"><c r="B3" t="b"><f t="shared" si="4"/><v>1</v></c></row>', true);
  const file = openXlsx("Manual", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.snapshot.calculationSettings?.mode).toBe("manual");
  expect(inputAt(file, "B3")).toEqual({ kind: "formula", formula: "=A3*2" });
  expect(file.snapshot.formulaResults?.map(({ row, result }) => [row, result])).toEqual([
    [1, { status: "value", value: 12 }], [2, { status: "value", value: true }]
  ]);
});

it("keeps cached values and preserves the original when a shared group has no valid master", () => {
  const bytes = sharedFile('<row r="2"><c r="B2"><f t="shared" si="4"/><v>12</v></c></row>');
  const file = openXlsx("Missing master", bytes);
  expect(file.restrictions).toContain("共享公式分组或引用无法展开");
  expect(inputAt(file, "B2")).toEqual({ kind: "value", value: 12 });
  expect(file.write(file.snapshot)).toEqual(bytes);
});

it("resolves implicit cell positions and preserves structured text and qualified references", () => {
  const bytes = sharedFile('<row><c><f t="shared" si="4" ref="A1:B1">SUM($A$2,A2,Table1[Q1],\'Q1:Q2\'!A2,$B:C)</f></c>'
    + '<c><f t="shared" si="4"/></c></row>');
  const file = openXlsx("Implicit coordinates", bytes);
  expect(file.restrictions).toEqual([]);
  expect(inputAt(file, "B1")).toEqual({ kind: "formula", formula: "=SUM($A$2,B2,Table1[Q1],'Q1:Q2'!B2,$B:D)" });
});

it("protects overlapping or out-of-range groups and leaves their native caches readable", () => {
  const bytes = sharedFile('<row r="2"><c r="B2"><f t="shared" si="1" ref="B2:C2">A2*2</f><v>10</v></c>'
    + '<c r="C2"><f t="shared" si="2" ref="C2:D2">B2*2</f><v>20</v></c>'
    + '<c r="D2"><f t="shared" si="2"/><v>40</v></c>'
    + '<c r="E2"><f t="shared" si="3" ref="E2">D2*2</f><v>80</v></c>'
    + '<c r="F2"><f t="shared" si="3"/><v>160</v></c></row>');
  const file = openXlsx("Invalid coverage", bytes);
  expect(file.restrictions).toContain("共享公式分组或引用无法展开");
  expect(inputAt(file, "B2")).toEqual({ kind: "value", value: 10 });
  expect(inputAt(file, "D2")).toEqual({ kind: "value", value: 40 });
  expect(inputAt(file, "E2")).toEqual({ kind: "formula", formula: "=D2*2" });
  expect(inputAt(file, "F2")).toEqual({ kind: "value", value: 160 });
  expect(file.write(file.snapshot)).toEqual(bytes);
});

it("keeps shared caches that depend on an unsupported defined name while opening the other groups", () => {
  const bytes = sharedFile('<row r="2"><c r="B2"><f t="shared" si="1" ref="B2:B3">WorkItem</f><v>12</v></c>'
    + '<c r="C2"><f t="shared" si="2" ref="C2:C3">A2*2</f><v>18</v></c></row>'
    + '<row r="3"><c r="B3"><f t="shared" si="1"/><v>15</v></c><c r="C3"><f t="shared" si="2"/><v>20</v></c></row>',
  false, '<definedName name="WorkItem" localSheetId="0">Orders!$A2</definedName>');
  const file = openXlsx("Relative name", bytes);
  expect(file.restrictions).toContain("相对或动态定义名称");
  expect(inputAt(file, "B3")).toEqual({ kind: "value", value: 15 });
  expect(inputAt(file, "C3")).toEqual({ kind: "formula", formula: "=A3*2" });
  expect(file.write(file.snapshot)).toEqual(bytes);
});

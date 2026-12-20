import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { createXlsx, openXlsx } from "../../index";
import { spreadNs } from "../../opc/xml";
import { numericRow } from "./numeric";
import { scalarRow, writeScalarRow } from "./scalar";
import { XlsxReadBudget } from "./budget";
import { indexXlsxWorksheetRowBatches } from "./rows";

const path = "xl/worksheets/sheet1.xml";
/** @param number - First worksheet row in the source. @returns A native row with explicit numeric addresses. */
function row(number: number) {
  return `<row r="${number}">` + [..."ABCDEFGHIJ"].map((column, i) =>
    `<c r="${column}${number}" t="n"><v>${i === 3 ? "-3.25e-5" : i + 1}</v></c>`).join("") + "</row>";
}

/** @param first - Row for the eligible or exceptional case. @returns A multi-batch XML part. */
function worksheet(first: string) {
  return `<worksheet xmlns="${spreadNs}"><sheetData>${first}` +
    Array.from({ length: 14500 }, (_, i) => row(i + 2)).join("") + "</sheetData></worksheet>";
}

describe("shared dense worksheet inputs", () => {
  it("requires contiguous numeric cells and a verified native attribute order", () => {
    const first = row(1);
    const examples = [first, row(2).replace('r="B2"', 'r="K2"'), row(3).replace('r="C3"', 's="1" r="C3"'),
      row(4).replace("<v>2", "<f>1+1</f><v>2"), row(5).replace("<v>1", "<v>NaN"), row(6).replace('<row r=', '<row hidden="1" r=')];
    const xml = worksheet(first).replace(Array.from({ length: 6 }, (_, i) => row(i + 1)).join(""), examples.join(""));
    const plan = indexXlsxWorksheetRowBatches(xml, new XlsxReadBudget(0, {}), true);
    expect(plan?.packed?.rows.get(0)?.count).toBe(10);
    for (let i = 1; i < 6; i++) expect(plan?.packed?.rows.has(i)).toBe(false);
  });

  it("checks the authored addresses even when a producer supplies a shared row span hint", () => {
    const xml = row(2).replace('<row r="2">', '<row r="2" spans="1:16384">');
    expect(numericRow(xml, 0, xml.length, 1)?.numbers).toHaveLength(10);
    for (const hint of ["1:9", "2:10", "1:16385", "1:9 10:10", "1:0", '1:10" hidden="1', '1:10" s="1']) {
      const changed = xml.replace("1:16384", hint);
      expect(numericRow(changed, 0, changed.length, 1)).toBeUndefined();
    }
    for (const invalid of [xml.replace("B2", "C2"), xml.replace("A2", "A1"), xml.replace("A2", "A20")]) {
      expect(numericRow(invalid, 0, invalid.length, 1)).toBeUndefined();
    }
  });

  it("preserves row span hints when only a saved formula result changes", () => {
    const text = '<row r="2" spans="1:8"><c r="A2"><v>1</v></c><c r="B2"><f>A2*3</f><v>0</v></c></row>';
    const span = { start: 0, end: text.length, count: 0 };
    const source = scalarRow(text, 1, span);
    expect(source?.inputs).toHaveLength(2);
    expect(writeScalarRow(source!, "data", new Map(), { result: () => ({ status: "value", value: 3 }) }))
      .toBe(text.replace("<v>0", "<v>3"));
    expect(scalarRow(text.replace("1:8", "1:1"), 1, span)).toBeUndefined();
  });

  it("writes touched numeric rows from the sealed source and preserves native neighbours byte for byte", () => {
    const xml = worksheet('<row r="1"><c r="A1" t="inlineStr"><is><t>表头 🙂</t></is></c></row>');
    const parts = unzipSync(createXlsx({ version: 1, revision: 0, id: "test", name: "Book", sheets: [{ id: "sheet", name: "Test", cells: [] }] }));
    parts[path] = strToU8(xml);
    const original = zipSync(parts);
    const file = openXlsx("Data", original, { shareCellInputs: true });
    const snapshot = file.snapshot, sheet = snapshot.sheets[0]!;
    expect(sheet.cells).toHaveLength(145001);
    expect(sheet.cells[4]!.input).toEqual({ kind: "value", value: -3.25e-5 });
    expect(Object.isFrozen(sheet.cells[4]!.input)).toBe(true);
    const cells = sheet.cells.slice();
    cells[4] = { ...cells[4]!, input: { kind: "value", value: 88 } };
    cells[144999] = { ...cells[144999]!, input: { kind: "value", value: "新值" } };
    const edited = file.write({ ...snapshot, revision: 1, sheets: [{ ...sheet, cells }] }, { checkOpenCapacity: true });
    const result = strFromU8(unzipSync(edited)[path]!);
    expect(result.includes(row(149))).toBe(true);
    expect(result.includes(row(2))).toBe(false);
    expect(file.original().every((byte, index) => original[index] === byte)).toBe(true);
    const second = openXlsx("New", edited, { shareCellInputs: true });
    const opened = second.snapshot.sheets[0]!;
    expect(opened.cells.length).toBe(cells.length);
    for (const i of [0, 4, 22, 144999, 145000]) expect(opened.cells[i]).toEqual(cells[i]);
    const again = opened.cells.slice();
    again[144999] = { ...again[144999]!, input: { kind: "value", value: -91 } };
    const written = second.write({ ...second.snapshot, revision: 2, sheets: [{ ...opened, cells: again }] }, { checkOpenCapacity: true });
    expect(openXlsx("Again", written, { shareCellInputs: true }).snapshot.sheets[0]!.cells[144999]).toEqual(again[144999]);
  }, 30000);

  it("charges ordinary inputs, formulas, dense rows and the final archive together", () => {
    const budget = new XlsxReadBudget(9 * 1024 * 1024, { sheet: new Uint8Array(67 * 1024 * 1024) });
    expect(() => budget.check(2_000_020, 0)).toThrow(/内存/u);
    budget.check(2_000_020, 0, 2_000_000);
    budget.consumeNumeric(2_000_000);
    expect(() => budget.check(14000, 14000)).toThrow(/内存/u);
    expect(() => budget.chargePackage(25 * 1024 * 1024, {})).toThrow(/内存/u);
  });
});

it("retains styled numeric operands and patches only their value text in the original XML", () => {
  /** @param i - One-based row. @returns A mix of implicit, explicit default and non-default styles. */
  const styled = (i: number) => row(i).replace('">', '" spans="1:10">').replace('r="C' + i + '"', 'r="C' + i + '" s="0"')
    .replace('r="D' + i + '"', 'r="D' + i + '" s="1"');
  const xml = worksheet(styled(1)).replace(row(2), styled(2))
    .replace(row(3), styled(3).replace('r="C3" s="0"', 'r="C3"').replace('r="B3"', 'r="B3" s="0"'))
    .replace(row(4), styled(4).replace('r="C4" s="0"', 'r="C4" s="1"'))
    .replace(row(5), styled(5).replace('r="C5" s="0"', 'r="C5" s="1"').replace('r="D5" s="1"', 'r="D5"')).replace(row(14501), styled(14501));
  const plan = indexXlsxWorksheetRowBatches(xml, new XlsxReadBudget(0, {}), true);
  expect(plan?.packed?.rows.get(0)?.count).toBe(10);
  expect(plan?.packed?.styleBytes).toBe(5 * (128 + 2 * 96) + 128 + 96);
  const seed = unzipSync(createXlsx({ version: 1, revision: 0, id: "test", name: "Sales", sheets: [{
    id: "s", name: "Sales", cells: [{ row: 0, column: 3, input: { kind: "value", value: 1 } }],
    formats: [{ row: 0, column: 3, format: { numberFormat: "#,##0.00" } }]
  }] }));
  seed[path] = strToU8(xml);
  const file = openXlsx("Sales", zipSync(seed), { shareCellInputs: true });
  const sheet = file.snapshot.sheets[0]!;
  const styles = file.appearance.sheets.get(sheet.id)!.cellStyles;
  expect(styles[0]).toEqual({ 2: 0, 3: 1 });
  expect(styles[1]).toBe(styles[0]);
  expect(styles[2]).toEqual({ 1: 0, 3: 1 });
  expect(styles[3]).toEqual({ 2: 1, 3: 1 });
  expect(styles[4]).toEqual({ 2: 1 });
  expect(styles[5]).toBeUndefined();
  const cells = sheet.cells.slice();
  cells[3] = { ...cells[3]!, input: { kind: "value", value: 12.34 } };
  cells[145003] = { ...cells[145003]!, input: { kind: "value", value: 0.01 } };
  const saved = file.write({ ...file.snapshot, revision: 1, sheets: [{ ...sheet, cells }] }, { checkOpenCapacity: true });
  const updated = unzipSync(saved);
  const expected = xml.replace(styled(1), styled(1).replace("-3.25e-5", "12.34"))
    .replace(styled(14501), styled(14501).replace("-3.25e-5", "0.01"));
  expect(strFromU8(updated[path]!) === expected).toBe(true);
  expect(updated["xl/styles.xml"]).toEqual(seed["xl/styles.xml"]);
  const reopened = openXlsx("Sales", saved, { shareCellInputs: true });
  expect(reopened.appearance.sheets.get(sheet.id)?.cellStyles[14500]).toEqual({ 2: 0, 3: 1 });
  expect(reopened.snapshot.sheets[0]?.cells[145003]).toEqual(cells[145003]);
}, 30000);

it("accounts for every explicit style in the import and the final archive budget", () => {
  const budget = new XlsxReadBudget(9 * 1024 * 1024, { worksheet: new Uint8Array(70 * 1024 * 1024) });
  const two = 100000 * (128 + 2 * 96), four = 100000 * (128 + 4 * 96);
  budget.check(2000000, 0, 2000000, two);
  expect(() => budget.check(2000000, 0, 2000000, four)).toThrow(/内存/u);
  budget.consumeNumeric(2000000, two);
  expect(() => budget.chargePackage(10 * 1024 * 1024, {})).toThrow(/内存/u);
});

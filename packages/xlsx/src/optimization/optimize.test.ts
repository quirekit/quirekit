import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Element } from "@xmldom/xmldom";
import { expect, it } from "vitest";
import type { WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx } from "../create";
import { openXlsx } from "../package/read";
import { child, children, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../opc/xml";
import { optimizeXlsx } from "./optimize";

const sheetPath = "xl/worksheets/sheet1.xml";
const stylesPath = "xl/styles.xml";
const ledger: WorkbookSnapshot = { version: 1, id: "ledger", name: "应收", revision: 0,
  sheets: [{ id: "orders", name: "订单", cells: [] }, { id: "detail", name: "明细", visibility: "hidden", cells: [] }] };

/** @param extras - Additional package content to preserve. @returns Explicit native styles, cells and conditions. */
function fixture(extras: Record<string, Uint8Array> = {}) {
  const provisional = createXlsx({ ...ledger, sheets: [{ ...ledger.sheets[0]!, formats: [{ row: 0, column: 0, format: { bold: true } }] }, ledger.sheets[1]!] });
  const parts: Record<string, Uint8Array> = unzipSync(provisional);
  const styles = parsePart(parts[stylesPath], stylesPath);
  const stylesheet = rootOf(styles, spreadNs, "styleSheet");
  const formats = child(stylesheet, "cellXfs")!;
  const [normal, bold] = children(formats, "xf");
  formats.appendChild(normal!.cloneNode(true));
  formats.appendChild(bold!.cloneNode(true));
  const currency = bold!.cloneNode(true) as Element;
  currency.setAttribute("numFmtId", "2");
  currency.setAttribute("applyNumberFormat", "1");
  formats.appendChild(currency);
  formats.setAttribute("count", "5");
  const diff = child(stylesheet, "dxfs") ?? styles.createElementNS(spreadNs, "dxfs");
  diff.setAttribute("count", "1");
  diff.appendChild(styles.createElementNS(spreadNs, "dxf"));
  if (!diff.parentNode) stylesheet.insertBefore(diff, child(stylesheet, "tableStyles") ?? null);
  parts[stylesPath] = writePart(styles);

  /** @param priority - Original rule evaluation order. @returns Static native condition. */
  const comparison = (priority: number) => `<cfRule type="cellIs" dxfId="0" operator="greaterThan" priority="${priority}"><formula>5</formula></cfRule>`;
  /** @param priority - Original rule evaluation order. @returns An expression with non-repeatable results. */
  const volatile = (priority: number) => `<cfRule type="expression" dxfId="0" priority="${priority}"><formula>RAND()&gt;0.5</formula></cfRule>`;
  parts[sheetPath] = strToU8(`<worksheet xmlns="${spreadNs}"><dimension ref="A1:I100"/><cols><col min="5" max="5" style="3" width="14"/></cols>` +
    '<sheetData><row r="1"><c r="A1" s="3" t="inlineStr"><is><t>0007</t></is></c><c r="B1"/><c r="C1" s="4"><f>2+3</f><v>5</v></c>' +
    '<c r="D1" t="n"/><c r="E1"/><c r="F1" cm="1"/><c r="G1" s="3"/><c r="H1" s="0"/><c r="I1" t="inlineStr"><is><t/></is></c></row>' +
    '<row r="2" s="3" customFormat="1" ht="30" customHeight="1"><c r="A2"/></row>' +
    '<row r="3"><c r="A3"/><c><v>42</v></c></row><row r="100"><c r="G100"/></row></sheetData>' +
    `<conditionalFormatting sqref="C1">${comparison(1)}${comparison(2)}${volatile(3)}${volatile(4)}</conditionalFormatting></worksheet>`);
  return { ...parts, ...extras };
}

it("compacts explicit default blanks, cell formats and static duplicate rules without moving data", () => {
  const parts = fixture();
  const original = zipSync(parts, { level: 0 });
  const { optimized } = optimizeXlsx(original);
  expect(optimized).toMatchObject({ emptyCells: 4, duplicateStyles: 2, duplicateRules: 1 });
  expect(optimized!.bytes.length).toBeLessThan(original.length);
  const reopened = unzipSync(optimized!.bytes);
  const xml = strFromU8(reopened[sheetPath]!);
  expect(xml).toContain('<dimension ref="A1:I100"');
  expect(xml).toContain('<col min="5" max="5" style="1" width="14"');
  expect(xml).toContain('<c r="A1" s="1" t="inlineStr"><is><t>0007</t></is></c>');
  expect(xml).toContain('<c r="C1" s="2"><f>2+3</f><v>5</v></c>');
  expect(xml).toContain('<c r="E1"/><c r="F1" cm="1"/><c r="G1" s="1"/><c r="I1" t="inlineStr">');
  expect(xml).toContain('<row r="2" s="1" customFormat="1" ht="30" customHeight="1"><c r="A2"/></row>');
  expect(xml).toContain('<row r="3"><c r="A3"/><c><v>42</v></c></row>');
  expect(xml).not.toContain('<row r="100"');
  expect(xml).not.toContain('priority="2"');
  expect(xml.match(/RAND\(\)/gu)).toHaveLength(2);
  expect(strFromU8(reopened[stylesPath]!)).toContain('<cellXfs count="3">');
  expect(reopened["xl/workbook.xml"]).toEqual(parts["xl/workbook.xml"]);
  expect(reopened["xl/worksheets/sheet2.xml"]).toEqual(parts["xl/worksheets/sheet2.xml"]);
  const file = openXlsx("应收", optimized!.bytes);
  expect(file.snapshot.sheets[0]!.cells.slice(0, 2).map(cell => cell.input)).toEqual([
    { kind: "value", value: "0007" }, { kind: "formula", formula: "=2+3" }
  ]);
  expect(file.snapshot.sheets[1]!.visibility).toBe("hidden");
});

it("preserves opaque package data and avoids rewriting style indexes used by unknown parts", () => {
  const parts = fixture({ "xl/vendor/opaque.xml": strToU8('<vendorData index="3"/>') });
  const compact = optimizeXlsx(zipSync(parts, { level: 0 })).optimized!;
  expect(compact.duplicateStyles).toBe(0);
  expect(compact.emptyCells).toBe(4);
  const result = unzipSync(compact.bytes);
  expect(result[stylesPath]).toEqual(parts[stylesPath]);
  expect(result["xl/vendor/opaque.xml"]).toEqual(parts["xl/vendor/opaque.xml"]);
  expect(strFromU8(result[sheetPath]!)).toContain('<c r="A1" s="3"');
});

it("retains the row address marker when following rows have implicit positions", () => {
  const parts = fixture();
  const xml = strFromU8(parts[sheetPath]!);
  parts[sheetPath] = strToU8(xml.replace("</sheetData>", '<row><c><v>99</v></c></row></sheetData>'));
  const copy = optimizeXlsx(zipSync(parts, { level: 0 })).optimized!;
  const result = strFromU8(unzipSync(copy.bytes)[sheetPath]!);
  expect(result).toContain('<row r="100"/><row><c><v>99</v></c></row>');
});

it("protects stored style indexes when a worksheet relationship lies outside the directory", () => {
  const other = "xl/worksheets/unlisted.xml";
  const parts = fixture({ [other]: strToU8(`<worksheet xmlns="${spreadNs}"><sheetData><row r="1"><c r="A1" s="4"/></row></sheetData></worksheet>`) });
  const links = "xl/_rels/workbook.xml.rels";
  parts[links] = strToU8(strFromU8(parts[links]!).replace("</Relationships>",
    `<Relationship Id="rIdUnlisted" Type="${relationshipNs}/worksheet" Target="worksheets/unlisted.xml"/></Relationships>`));
  const result = optimizeXlsx(zipSync(parts, { level: 0 })).optimized!;
  expect(result.duplicateStyles).toBe(0);
  const files = unzipSync(result.bytes);
  expect(files[stylesPath]).toEqual(parts[stylesPath]);
  expect(files[other]).toEqual(parts[other]);
});

it("reports signed packages and never replaces an equal or smaller archive", () => {
  const signed = zipSync(fixture({ "_xmlsignatures/sig1.xml": strToU8("<signature/>") }), { level: 0 });
  expect(optimizeXlsx(signed)).toEqual({ originalSize: signed.length, limitation: "signature" });
  const macro = zipSync(fixture({ "xl/vbaProject.bin": new Uint8Array(5) }), { level: 0 });
  expect(optimizeXlsx(macro)).toEqual({ originalSize: macro.length, limitation: "macro" });
  const basic = zipSync(unzipSync(createXlsx(ledger)), { level: 9 });
  expect(optimizeXlsx(basic)).toEqual({ originalSize: basic.length });
});

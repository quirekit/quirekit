import { DOMParser, onErrorStopParsing } from "@xmldom/xmldom";
import { strToU8, unzipSync, zipSync } from "fflate";
import { afterEach, expect, it, vi } from "vitest";
import { createXlsx, openXlsx } from "../../index";
import { spreadNs } from "../../opc/xml";

const worksheetPart = "xl/worksheets/sheet1.xml";
const rowFiller = "<!--" + "表🙂".repeat(50_000) + "-->\r\n";

/** @param body - Worksheet rows, including any special native values. @param tail - Worksheet metadata after the rows.
 * @returns XLSX large enough to use the browser's bounded worksheet reader. */
function workbookFile(body: string, tail = ""): Uint8Array {
  const seed = createXlsx({ version: 1, revision: 0, id: "test", name: "Book", sheets: [{ id: "sheet", name: "Test", cells: [] }] });
  const parts = unzipSync(seed);
  const paddingRows = `<s:row>${rowFiller}</s:row>`.repeat(16);
  parts[worksheetPart] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>\r\n<s:worksheet xmlns:s="${spreadNs}">
    <s:sheetData xmlns:p="${spreadNs}">${body}${paddingRows}<p:row><p:c t="inlineStr"><p:is><p:t>末行 &amp; 🙂</p:t></p:is></p:c></p:row>
    </s:sheetData>${tail}</s:worksheet>`);
  return zipSync(parts);
}

/** @returns A native-parser spy whose worksheets use the same XML nodes as the portable oracle. */
function watchNativeParser() {
  const browser = new DOMParser({ onError: onErrorStopParsing });
  const parse = vi.fn((xml: string, contentType: "application/xml") => browser.parseFromString(xml, contentType));
  vi.stubGlobal("DOMParser", class { parseFromString = parse; });
  return parse;
}

afterEach(() => vi.unstubAllGlobals());

it("parses bounded worksheet batches in native order and writes from the original XML", () => {
  const file = workbookFile(`<s:row r="4" ht="19.5" customHeight="1"><p:c r="B4" t="inlineStr"><p:is><p:t>字 &lt; &amp;</p:t></p:is></p:c>
    <s:c><s:f>LEN(B4)</s:f><s:v>5</s:v></s:c></s:row><s:row hidden="1"><s:c><s:v>5.25</s:v></s:c></s:row>`,
    '<s:mergeCells count="1"><s:mergeCell ref="A1:B1"/></s:mergeCells>');
  const expected = openXlsx("Large", file);
  const parse = watchNativeParser();
  const result = openXlsx("Large", file);
  const sheet = result.snapshot.sheets[0]!;
  const originalSheet = expected.snapshot.sheets[0]!;
  expect(parse.mock.calls.length).toBeGreaterThan(2);
  expect(Math.max(...parse.mock.calls.map(([xml]) => xml.length))).toBeLessThan(600_000);
  expect(sheet.cells).toEqual(originalSheet.cells);
  expect(sheet.cells.at(-1)).toEqual({ row: 21, column: 0, input: { kind: "value", value: "末行 & 🙂" } });
  expect(result.appearance.sheets.get(sheet.id)?.rows).toEqual(expected.appearance.sheets.get(originalSheet.id)?.rows);
  expect(sheet.merges?.map(range => [range.startRow, range.endColumn])).toEqual([[0, 1]]);
  expect(result.restrictions).toEqual(expected.restrictions);
  expect(result.write(result.snapshot)).toEqual(file);

  const cells = sheet.cells.map(cell => cell.row === 21 ? { ...cell, input: { kind: "value", value: "已更新" } as const } : cell);
  const edited = result.write({ ...result.snapshot, sheets: [{ ...sheet, cells }] });
  vi.unstubAllGlobals();
  expect(openXlsx("Reopened", edited).snapshot.sheets[0]?.cells).toEqual(cells);
});

it.each([
  ["shared formulas", '<s:row r="1"><s:c r="B1"><s:f t="shared" si="1" ref="B1:B2">A1*2</s:f></s:c></s:row><s:row><s:c r="B2"><s:f t="shared" si="1"/></s:c></s:row>', ""],
  ["native row outlines", '<s:row r="1" outlineLevel="1"><s:c><s:v>1</s:v></s:c></s:row>', ""],
  ["native filters", '<s:row r="1"><s:c><s:v>1</s:v></s:c></s:row>', '<s:autoFilter ref="A1:A17"/>']
])("retains the whole worksheet reader for %s", (_name, rows, tail) => {
  const file = workbookFile(rows, tail);
  const expected = openXlsx("Large", file);
  const parse = watchNativeParser();
  const result = openXlsx("Large", file);
  expect(parse).toHaveBeenCalledTimes(1);
  expect(result.snapshot.sheets[0]?.cells).toEqual(expected.snapshot.sheets[0]?.cells);
  expect(result.restrictions).toEqual(expected.restrictions);
});

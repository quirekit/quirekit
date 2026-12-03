import { DOMParser, onErrorStopParsing } from "@xmldom/xmldom";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterEach, expect, it, vi } from "vitest";
import { createXlsx, openXlsx } from "../index";
import { spreadNs } from "./xml";

const worksheetPart = "xl/worksheets/sheet1.xml";
const source = createXlsx({ version: 1, revision: 0, id: "test", name: "Worksheet", sheets: [
  { id: "sheet", name: "Sheet", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "  Keep & <字>  " } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=LEN(A1)" } }
  ] }
] });

afterEach(() => vi.unstubAllGlobals());

it("uses platform XML only for the worksheet read and retains the portable writer", () => {
  const browser = new DOMParser({ onError: onErrorStopParsing });
  const parse = vi.fn((xml: string, type: "application/xml") => browser.parseFromString(xml, type));
  vi.stubGlobal("DOMParser", class { parseFromString = parse; });

  const file = openXlsx("Example", source);
  const sheet = file.snapshot.sheets[0]!;
  expect(parse).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("<sheetData>"), "application/xml");
  expect(sheet.cells[0]?.input).toEqual({ kind: "value", value: "  Keep & <字>  " });
  const changed = file.write({ ...file.snapshot, sheets: [{ ...sheet, cells: [
    { row: 0, column: 0, input: { kind: "value", value: " 新值 " } }, sheet.cells[1]!
  ] }] });
  expect(parse).toHaveBeenCalledTimes(1);
  expect(openXlsx("Reopened", changed).snapshot.sheets[0]?.cells).toEqual([
    { row: 0, column: 0, input: { kind: "value", value: " 新值 " } },
    { row: 0, column: 1, input: { kind: "formula", formula: "=LEN(A1)" } }
  ]);
});

it("falls back from an embedded native parser error and rejects DTDs before either parser runs", () => {
  const partial = new DOMParser().parseFromString(`<worksheet xmlns="${spreadNs}">
    <parsererror xmlns="http://www.mozilla.org/newlayout/xml/parsererror.xml"/>
  </worksheet>`, "application/xml");
  const parse = vi.fn(() => partial);
  vi.stubGlobal("DOMParser", class { parseFromString = parse; });

  expect(openXlsx("Example", source).snapshot.sheets[0]?.cells).toHaveLength(2);
  expect(parse).toHaveBeenCalledTimes(1);
  const parts = unzipSync(source);
  parts[worksheetPart] = strToU8("<!DOCTYPE worksheet>" + strFromU8(parts[worksheetPart]!));
  expect(() => openXlsx("DTD", zipSync(parts))).toThrow(/包含不支持的文档类型声明/u);
  expect(parse).toHaveBeenCalledTimes(1);
});

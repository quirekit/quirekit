import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx } from "../create";
import { openXlsx } from "../package/read";

const fixture = readFileSync(new URL("../../fixtures/external-links/cached-report.xlsx", import.meta.url));

it("uses native slot order and retains untouched relationship parts through ordinary edits", () => {
  const file = openXlsx("回款报告", fixture);
  expect(file.restrictions).toEqual([]);
  expect(file.snapshot.externalLinks?.map(({ slot, name }) => [slot, name])).toEqual([[1, "receivables.xlsx"], [2, "previous.xlsx"]]);
  expect(file.snapshot.externalLinks?.[0]?.sheets).toMatchObject([
    { name: "目录", cells: [] },
    { name: "回款 明细", cells: [
      { row: 1, column: 1, result: { status: "value", value: 7 } },
      { result: { status: "value", value: 13 } }, { result: { status: "value", value: null } },
      { result: { status: "value", value: "0007" } }, { result: { status: "error", code: "#N/A" } }
    ] }
  ]);
  const snapshot = file.snapshot;
  const [sheet] = snapshot.sheets;
  const bytes = file.write({ ...snapshot, revision: 1, sheets: [
    { ...sheet!, cells: sheet!.cells.map(cell => cell.row === 0 && cell.column === 1
      ? { ...cell, input: { kind: "value", value: 30 } } : cell) }
  ] }, { result: ({ row }) => ({ status: "value", value: row === 3 ? 41 : 20 }) });
  const original = unzipSync(fixture), saved = unzipSync(bytes);
  for (const path of Object.keys(original).filter(path => path.startsWith("xl/externalLinks/"))) {
    expect(saved[path]).toEqual(original[path]);
  }
  expect(strFromU8(saved["xl/worksheets/sheet1.xml"]!)).toMatch(/<f>A2-A3\+B1<\/f><v>41<\/v>/u);
  expect(openXlsx("回款报告", bytes).snapshot.externalLinks).toEqual(snapshot.externalLinks);
});

it("keeps a workbook with an unrecognized link part or formula qualifier as the original file", () => {
  const parts = unzipSync(fixture);
  const path = "xl/externalLinks/externalLink1.xml";
  parts[path] = strToU8(strFromU8(parts[path]!).replace('sheetId="1"', 'sheetId="10"'));
  const bytes = zipSync(parts);
  const file = openXlsx("失效来源", bytes);
  expect(file.restrictions).toContain("暂未支持的外部工作簿部件");
  expect(file.snapshot.externalLinks).toBeUndefined();
  expect(file.write(file.snapshot)).toEqual(bytes);

  const foreign = unzipSync(fixture);
  const sheet = "xl/worksheets/sheet1.xml";
  foreign[sheet] = strToU8(strFromU8(foreign[sheet]!).replace("[1]", "[5]"));
  expect(openXlsx("未知来源", zipSync(foreign)).restrictions).toContain("外部工作簿引用");
});

it("saves formulas against the original source directory and rejects dangling native links", () => {
  const file = openXlsx("回款报告", fixture);
  const { snapshot } = file;
  const sheet = snapshot.sheets[0]!;
  const formula = "='[2]回款 明细'!$B$2";
  const linked = { ...snapshot, sheets: [{ ...sheet, cells: [
    ...sheet.cells, { row: 0, column: 2, input: { kind: "formula" as const, formula } }
  ] }] };
  expect(openXlsx("新增引用", file.write(linked)).restrictions).toEqual([]);

  const withoutSource = { ...linked, externalLinks: undefined };
  expect(() => createXlsx(withoutSource)).toThrow("公式中的外部引用缺少原生来源工作簿或工作表");
  const unknownSheet = { ...linked, sheets: [{ ...sheet, cells: [
    ...sheet.cells, { row: 0, column: 2, input: { kind: "formula" as const, formula: "='[1]不存在的工作表'!A1" } }
  ] }] };
  expect(() => file.write(unknownSheet)).toThrow("公式中的外部引用缺少原生来源工作簿或工作表");
});

it("writes newly selected file links and refreshes an imported cache without changing its external relationship", () => {
  const input = openXlsx("来源缓存", fixture);
  const first = input.snapshot.externalLinks![0]!;
  const sheet = first.sheets[1]!;
  const refreshed = { ...first, sheets: [first.sheets[0]!, { ...sheet, cells: [
    { row: 1, column: 1, result: { status: "value" as const, value: 67 } }, ...sheet.cells.slice(1)
  ] }] };
  const bytes = input.write({ ...input.snapshot, externalLinks: [refreshed, input.snapshot.externalLinks![1]!] });
  const saved = unzipSync(bytes);
  const original = unzipSync(fixture);
  expect(saved["xl/externalLinks/_rels/externalLink1.xml.rels"]).toEqual(original["xl/externalLinks/_rels/externalLink1.xml.rels"]);
  expect(saved["xl/externalLinks/externalLink2.xml"]).toEqual(original["xl/externalLinks/externalLink2.xml"]);
  expect(openXlsx("更新", bytes).snapshot.externalLinks?.[0]).toEqual(refreshed);

  const name = "回款 十月#.xlsx";
  const local = createXlsx({ ...input.snapshot, sheets: [{ ...input.snapshot.sheets[0]!, cells: [
    { row: 0, column: 0, input: { kind: "formula", formula: "='[1]回款 明细'!$B$2" } }
  ] }], externalLinks: [{ ...refreshed, name, localFile: true }], formulaResults: undefined });
  const native = unzipSync(local);
  expect(strFromU8(native["xl/externalLinks/_rels/externalLink1.xml.rels"]!)).toContain(`Target="${encodeURIComponent(name)}"`);
  expect(strFromU8(native["xl/externalLinks/externalLink1.xml"]!)).toContain('<sheetData sheetId="1">');
  const reopened = openXlsx("新文件", local);
  expect(reopened.restrictions).toEqual([]);
  expect(reopened.snapshot.externalLinks?.[0]).toEqual({ ...refreshed, name });
});

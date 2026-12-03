import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../../index";

const workbookPart = "xl/workbook.xml";
const seed: WorkbookSnapshot = {
  id: "names", version: 1, name: "设置", revision: 0, sheets: [
    { id: "first", name: "汇总", cells: [] },
    { id: "detail", name: "O'Brien", cells: [] }
  ],
  definedNames: [
    { id: "user-range", name: "订单", target: { kind: "range", range: parseWorkbookRange("detail", "D2:D4") } },
    { id: "label", name: "状态", scopeSheetId: "detail", target: { kind: "value", value: '已核"对' }, comment: "说明" }
  ]
};

it("uses native range and scalar names, preserves source bytes, and rewrites scope indices on moves", async () => {
  const bytes = createXlsx(seed);
  const source = openXlsx("设置", bytes);
  expect(source.restrictions).toEqual([]);
  expect(source.write(source.snapshot)).toEqual(bytes);
  expect(source.snapshot.definedNames).toMatchObject([
    { name: "订单", target: { kind: "range", range: { sheetId: "2", startColumn: 3 } } },
    { name: "状态", scopeSheetId: "2", target: { kind: "value", value: '已核"对' }, comment: "说明" }
  ]);
  const book = await openWorkbook(source.snapshot);
  try {
    const target = parseWorkbookRange("2", "A1");
    const reviewed = book.prepare({ operationId: "move", baseRevision: 0, commands: [
      { name: "moveWorksheet", target, params: { position: 1 } },
      { name: "renameWorksheet", target, params: { name: "来源数据" } }
    ] });
    await book.commit(reviewed.id);
    const changed = source.write(book.snapshot());
    const xml = strFromU8(unzipSync(changed)[workbookPart]!);
    expect(xml).toContain("name=\"状态\" localSheetId=\"0\"");
    expect(xml).toContain("'来源数据'!$D$2:$D$4");
    const reopened = openXlsx("重新打开", changed);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.definedNames?.[1]?.scopeSheetId).toBe(reopened.snapshot.sheets[0]?.id);
  } finally { await book.close(); }
});

it("retains unsupported dynamic names and their source archive", () => {
  const parts = unzipSync(createXlsx(seed));
  parts[workbookPart] = strToU8(strFromU8(parts[workbookPart]!).replace("'O''Brien'!$D$2:$D$4", "OFFSET('O''Brien'!$D$2,0,0,3,1)"));
  const bytes = zipSync(parts);
  const source = openXlsx("动态定义", bytes);
  expect(source.restrictions).toContain("相对或动态定义名称");
  expect(source.original()).toEqual(bytes);
});

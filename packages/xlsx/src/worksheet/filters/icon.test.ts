import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { createXlsx, openXlsx } from "../../index";

const sheetId = "ledger";
const range = parseWorkbookRange(sheetId, "A1:B5");
const part = "xl/worksheets/sheet1.xml";
const star = { set: "3Stars", index: 2 } as const;
const seed: WorkbookSnapshot = { id: "icons", version: 1, revision: 0, name: "Icon data", sheets: [{
  id: sheetId, name: "Ledger", cells: [["Name", "Amount"], ["Alpha", 20], ["Beta", 80], ["Gamma", 40], ["Delta", 90]]
    .flatMap((line, row) => line.map((value, column) => ({ row, column, input: { kind: "value", value } }))),
  conditionalFormats: [{ id: "stars", ranges: [parseWorkbookRange(sheetId, "B2:B4")], style: {}, stopIfTrue: false,
    predicate: { kind: "iconSet", set: "3Stars", reverse: false, showValue: true, thresholds: [
      { type: "percent", value: 33, inclusive: true }, { type: "percent", value: 67, inclusive: true }
    ] } }]
}] };

/** @param source - Workbook package. @param update - Represents a different native producer. @returns Repacked fixture. */
function changeSheet(source: Uint8Array, update: (xml: string) => string): Uint8Array {
  const parts = unzipSync(source);
  parts[part] = strToU8(update(strFromU8(parts[part]!)));
  return zipSync(parts);
}

it("retains WPS-compatible multi-icon criteria and independently restores the native hidden rows", async () => {
  const columns = [{ column: 1, rule: { kind: "icon", icons: [null, star] } }] as const;
  const keys = [{ column: "B", icon: star, position: "last" }, { column: "A", direction: "asc" }] as const;
  const source = createXlsx({ ...seed, sheets: [{ ...seed.sheets[0]!,
    autoFilter: { range, columns, hiddenRows: [1, 3] },
    sorts: { filter: { range: { ...range, startRow: 1 }, keys } }
  }] });
  const xml = strFromU8(unzipSync(source)[part]!);
  expect(xml).toContain('<iconFilter iconSet="3Arrows"/>');
  expect(xml).toContain('<x14:iconFilter iconSet="3Stars" iconId="2"/>');
  expect(xml).toContain('<x14:sortCondition iconSet="3Stars" iconId="2" ref="B2:B5" sortBy="icon" descending="1"/>');
  const wps = changeSheet(source, text => text.replace(/<ext uri="urn:quirekit:spreadsheet:filter-visibility:1">.*?<\/ext>/u, "")
    .replace('ref="A1:B5"', 'ref="A1:B5" xmlns:et="http://www.wps.cn/officeDocument/2017/etCustomData" et:filterBottomFollowUsedRange="0"')
    .replace('ref="B2:B5" sortBy="icon"', 'ref="B1" sortBy="icon"'));
  const file = openXlsx("External icon filter", wps);
  const sheet = file.snapshot.sheets[0]!;
  expect(file.restrictions).toEqual([]);
  expect(sheet.autoFilter).toMatchObject({ columns, hiddenRows: [1, 3] });
  expect(sheet.sorts?.filter?.keys).toEqual(keys);
  expect(file.write(file.snapshot)).toEqual(wps);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const target = { ...range, sheetId: sheet.id };
    await workbook.commit(workbook.prepare({ operationId: "clear", baseRevision: workbook.revision, commands: [
      { name: "clearWorksheetFilter", target, params: {} }
    ] }).id);
    expect(workbook.filteredRows(sheet.id)).toEqual([]);
    expect(workbook.isCellHidden({ sheetId: sheet.id, row: 3, column: 1 })).toBe(false);
    const reopened = openXlsx("Cleared", file.write(workbook.snapshot()));
    expect(reopened.snapshot.sheets[0]?.autoFilter).toMatchObject({ columns: [], hiddenRows: [] });
    expect(reopened.snapshot.sheets[0]?.sorts?.filter?.keys).toEqual(keys);
    await workbook.undo("restore");
    expect(file.write(workbook.snapshot())).toEqual(wps);
  } finally { await workbook.close(); }

  const unknown = changeSheet(wps, text => text.replace('x14:iconFilter iconSet="3Stars" iconId="2"', 'x14:iconFilter iconSet="3Stars" iconId="3"'));
  const retained = openXlsx("Unknown icon", unknown);
  expect(retained.restrictions).toContain("自动筛选使用暂未支持的列条件");
  expect(retained.write(retained.snapshot)).toEqual(unknown);
});

it("keeps manual visibility when a saved icon filter and its source thresholds disagree", () => {
  const sheet = seed.sheets[0]!;
  const icon = { set: "3Arrows", index: 2 } as const;
  const rule = sheet.conditionalFormats![0]!;
  if (rule.predicate.kind !== "iconSet") throw new Error("The fixture needs a conditional icon set.");
  const source = createXlsx({ ...seed, sheets: [{ ...sheet,
    conditionalFormats: [{ ...rule, predicate: { ...rule.predicate, set: "3Arrows" } }],
    autoFilter: { range, columns: [{ column: 1, rule: { kind: "icon", icons: [icon] } }], hiddenRows: [1, 4] },
    dimensions: { rows: [{ first: 1, last: 1, hidden: true }], columns: [] }
  }] });
  const file = openXlsx("Manual overlap", source);
  const imported = file.snapshot.sheets[0]!;
  expect(file.restrictions).toEqual([]);
  expect(imported.autoFilter).toMatchObject({ columns: [{ rule: { kind: "icon", icons: [icon] } }], hiddenRows: [1, 4] });
  expect(file.appearance.sheets.get(imported.id)?.rows.get(1)?.hidden).toBe(true);
  expect(file.appearance.sheets.get(imported.id)?.rows.get(4)?.hidden).toBe(false);
});

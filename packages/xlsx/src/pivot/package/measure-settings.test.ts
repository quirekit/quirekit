import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { formatWorkbookRange, openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { openXlsx } from "../../index";

const bytes = readFileSync(new URL("../../../test/fixtures/wps-pivot-measure-settings.xlsx", import.meta.url));

it("opens WPS reports with value rules, all three rank units and measure sort scopes", async () => {
  const file = openXlsx("WPS PivotTable value settings", bytes);
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const tables = workbook.pivotTables();
    expect(tables.map(({ name, output }) => [name, formatWorkbookRange(output)])).toEqual([
      ["QuarterValueSort", "A3:I12"], ["TopQuarter", "A3:I10"], ["BatchOver70", "A3:I9"], ["QuarterThenBatch", "A3:I9"],
      ["NoQuarter", "A3:I6"], ["TopPercent", "A3:I10"], ["TopSum", "A3:I14"], ["RegionOutside", "A3:F14"], ["RegionValueSort", "A3:I14"]
    ]);
    expect(tables[0]?.fieldSettings).toContainEqual({ field: 2, sort: { direction: "desc", measure: 0 } });
    expect(tables[1]?.fieldSettings).toContainEqual({ field: 2, sort: { direction: "desc", measure: 0 },
      filter: { kind: "rank", measure: 0, order: "top", unit: "items", count: 1 } });
    expect(tables[3]?.fieldSettings?.map(entry => entry.field)).toEqual([2, 4]);
    expect(tables[5]?.fieldSettings).toContainEqual({ field: 2, sort: "asc",
      filter: { kind: "rank", measure: 0, order: "top", unit: "percent", count: 50 } });
    expect(tables[6]?.fieldSettings).toContainEqual({ field: 2, sort: "asc",
      filter: { kind: "rank", measure: 0, order: "top", unit: "sum", count: 150 } });
    expect(tables[7]?.fieldSettings).toContainEqual({ field: 0,
      filter: { kind: "value", measure: 0, operator: "notBetween", first: 95, second: 105 } });
    expect(tables[8]?.fieldSettings).toContainEqual({ field: 0, sort: { direction: "asc", measure: 0 } });
    const values = tables.map(({ output }) => {
      const { result } = workbook.readCell({ sheetId: output.sheetId, row: output.endRow, column: output.endColumn });
      return "value" in result ? result.value : undefined;
    });
    expect(values).toEqual([160, 120, 100, 100, null, 120, 210, 110, 210]);
    const ranked = tables[1]!;
    const { sheetId } = ranked.output;
    await workbook.commit(workbook.prepare({ operationId: "refresh-ranked-report", baseRevision: workbook.revision, commands: [
      { name: "setCells", target: parseWorkbookRange(ranked.source.sheetId, "N7"), params: { value: 0 } },
      { name: "refreshPivotTable", target: parseWorkbookRange(sheetId, "A3"), params: { id: ranked.id } }
    ] }).id);
    expect(workbook.pivotTables()[1]?.fieldSettings).toEqual(ranked.fieldSettings);
    expect(workbook.readCell({ sheetId, row: 5, column: 0 }).result).toMatchObject({ value: "Q1" });
    expect(workbook.readCell({ sheetId, row: 9, column: 8 }).result).toMatchObject({ value: 90 });
    expect(workbook.pivotTables()[5]?.cache.records).toEqual(tables[5]?.cache.records);
    await workbook.undo("undo-ranked-refresh");
    expect(workbook.readCell({ sheetId, row: 9, column: 8 }).result).toMatchObject({ value: 120 });
  } finally { await workbook.close(); }
});

it("saves edited numeric evaluation order and reloads value rules and bottom rank as native settings", async () => {
  const file = openXlsx("Value settings", bytes);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const ordered = workbook.pivotTables().find(table => table.name === "QuarterThenBatch")!;
    const ranked = workbook.pivotTables().find(table => table.name === "TopQuarter")!;
    const orderedTarget = parseWorkbookRange(ordered.output.sheetId, "A3");
    await workbook.commit(workbook.prepare({ operationId: "rewrite-native-measures", baseRevision: workbook.revision, commands: [
      { name: "setPivotFieldSettings", target: orderedTarget, params: { id: ordered.id, field: 2,
        filter: { kind: "value", measure: 0, operator: "greaterThan", first: 105 } } },
      { name: "setPivotFieldSettings", target: parseWorkbookRange(ranked.output.sheetId, "A3"), params: { id: ranked.id, field: 2,
        filter: { kind: "rank", measure: 0, order: "bottom", unit: "percent", count: 40 } } }
    ] }).id);

    const written = file.write(workbook.snapshot());
    const native = Object.entries(unzipSync(written)).filter(([path]) => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))
      .map(([, data]) => strFromU8(data));
    const orderedXml = native.find(xml => xml.includes('name="QuarterThenBatch"'));
    expect(orderedXml).toMatch(/fld="4" type="valueGreaterThan" id="0" evalOrder="0" iMeasureFld="0"/u);
    expect(orderedXml).toMatch(/fld="2" type="valueGreaterThan" id="1" evalOrder="1" iMeasureFld="0"/u);
    const rankedXml = native.find(xml => xml.includes('name="TopQuarter"'));
    expect(rankedXml).toContain("<autoSortScope>");
    expect(rankedXml).toMatch(/<top10 [^>]*top="0" percent="1"/u);
    const saved = openXlsx("Reopened value settings", written);
    expect(saved.restrictions).toEqual([]);
    const rereadOrdered = saved.snapshot.pivotTables?.find(table => table.name === ordered.name);
    expect(rereadOrdered?.fieldSettings?.map(entry => entry.field)).toEqual([4, 2]);
    expect(formatWorkbookRange(rereadOrdered!.output)).toBe("A3:I6");
    const rereadRanked = saved.snapshot.pivotTables?.find(table => table.name === ranked.name);
    expect(rereadRanked?.fieldSettings).toContainEqual({ field: 2, sort: { direction: "desc", measure: 0 },
      filter: { kind: "rank", measure: 0, order: "bottom", unit: "percent", count: 40 } });
    expect(formatWorkbookRange(rereadRanked!.output)).toBe("A3:I10");
    await workbook.undo("undo-native-value-settings");
    expect(workbook.pivotTables().find(table => table.id === ordered.id)?.fieldSettings).toEqual(ordered.fieldSettings);
  } finally { await workbook.close(); }
});

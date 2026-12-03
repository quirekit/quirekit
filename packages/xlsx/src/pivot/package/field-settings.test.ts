import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { openXlsx } from "../../index";

it("keeps WPS axis member and label filters and rewrites native sort settings", async () => {
  const bytes = readFileSync(new URL("../../../test/fixtures/wps-pivot-field-filters.xlsx", import.meta.url));
  const file = openXlsx("Field filter samples", bytes);
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const [filtered, sorted] = workbook.pivotTables();
    expect(filtered?.fieldSettings).toEqual([
      { field: 0, filter: { kind: "members", mode: "include", items: ["华东"] } },
      { field: 2, filter: { kind: "label", operator: "contains", first: "1" } },
      { field: 4, filter: { kind: "members", mode: "include", items: ["A"] } }
    ]);
    expect(sorted?.fieldSettings).toEqual([{ field: 2, sort: "asc" }]);
    const initial = openXlsx("Saved label filter", file.write(workbook.snapshot()));
    expect(initial.restrictions).toEqual([]);
    expect(initial.snapshot.pivotTables?.[0]?.fieldSettings).toEqual(filtered?.fieldSettings);
    const { id, output: { sheetId }, source } = filtered!;
    const target = parseWorkbookRange(sheetId, "A3");
    expect(workbook.readCell({ sheetId, row: 8, column: 4 }).result).toMatchObject({ value: 10 });
    await workbook.commit(workbook.prepare({ operationId: "filter-and-sort-axis", baseRevision: workbook.revision,
      commands: [
        { name: "setPivotFieldSettings", target, params: { id, field: 2, filter: null, sort: "desc" } },
        { name: "setPivotFieldSettings", target, params: { id, field: 4, filter: { kind: "members", mode: "exclude", items: ["B"] } } }
      ]
    }).id);
    const selection = workbook.pivotTables()[0]!.fieldSettings!;
    const { output } = workbook.pivotTables()[0]!;
    expect(workbook.readCell({ sheetId, row: output.endRow, column: output.endColumn }).result).toMatchObject({ value: 70 });

    const written = file.write(workbook.snapshot());
    const definitions = unzipSync(written);
    const native = Object.entries(definitions).filter(([path]) => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))
      .map(([, bytes]) => strFromU8(bytes)).find(xml => xml.includes('name="FilteredQuarter"'));
    expect(native).toMatch(/sortType="descending"/u);
    expect(native).toMatch(/includeNewItemsInFilter="1"/u);
    expect(native).toMatch(/hideNewItems="1"/u);
    expect(native?.match(/h="1"/gu)).toHaveLength(2);
    const saved = openXlsx("Saved field filters", written);
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.pivotTables?.[0]?.fieldSettings).toEqual(selection);
    expect(saved.snapshot.pivotTables?.[0]?.source).toEqual(source);
    await workbook.commit(workbook.prepare({ operationId: "refresh-axis-filter", baseRevision: workbook.revision, commands: [
      { name: "setCells", target: parseWorkbookRange(source.sheetId, "O3"), params: { value: "C" } },
      { name: "refreshPivotTable", target, params: { id } }
    ] }).id);
    const refreshed = workbook.pivotTables()[0]!.output;
    expect(workbook.readCell({ sheetId, row: refreshed.endRow, column: refreshed.endColumn }).result).toMatchObject({ value: 100 });
    expect(workbook.pivotTables()[1]?.cache.records).toEqual(sorted?.cache.records);
    await workbook.undo("undo-axis-refresh");
    await workbook.undo("undo-field-filters");
    expect(workbook.pivotTables()[0]?.fieldSettings).toEqual(filtered?.fieldSettings);
  } finally { await workbook.close(); }
});

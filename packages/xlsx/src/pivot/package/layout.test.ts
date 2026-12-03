import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { openWorkbook, parseWorkbookRange } from "@quirekit/workbook";
import { openXlsx } from "../../index";

it("edits and refreshes native WPS compact and outline layouts with one cache", async () => {
  const bytes = readFileSync(new URL("../../../test/fixtures/wps-pivot-report-layouts.xlsx", import.meta.url));
  const file = openXlsx("Pivot layout samples", bytes);
  expect(file.restrictions).toEqual([]);
  expect(file.snapshot.pivotTables?.map(({ reportLayout }) => reportLayout)).toEqual([
    { form: "compact", repeatLabels: false }, { form: "compact", repeatLabels: false }, { form: "outline", repeatLabels: true }
  ]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const compact = workbook.pivotTables().find(({ name }) => name === "CompactQuarter")!;
    const headings = workbook.pivotTables().find(({ name }) => name === "CompactHeadings")!;
    const outline = workbook.pivotTables().find(({ name }) => name === "OutlineQuarter")!;
    const { sheetId } = outline.output;
    expect(workbook.readFormat({ sheetId: compact.output.sheetId, row: 6, column: 0 }).indent).toBe(1);
    expect(workbook.readCell({ sheetId: headings.output.sheetId, row: 5, column: 5 }).input).toBeNull();
    expect(workbook.readCell({ sheetId, row: 6, column: 0 }).result).toMatchObject({ value: "Q1" });
    const target = parseWorkbookRange(sheetId, "A3");
    const { id, name, cache, rowFields, columnFields, values, filters } = outline;
    await workbook.commit(workbook.prepare({ operationId: "display-compact", baseRevision: workbook.revision,
      commands: [{ name: "setPivotTable", target, params: { id, name, rowFields, columnFields, values, filters,
        source: { sheetId: outline.source.sheetId, range: "K1:O7" }, reportLayout: { form: "compact", repeatLabels: true } } }]
    }).id);
    expect(workbook.readCell({ sheetId, row: 5, column: 7 }).result).toMatchObject({ value: 90 });
    expect(workbook.readCell({ sheetId, row: 5, column: 8 }).input).toBeNull();
    expect(workbook.readCell({ sheetId, row: 6, column: 0 }).result).toMatchObject({ value: "A" });
    expect(workbook.readFormat({ sheetId, row: 6, column: 0 }).indent).toBe(1);
    await workbook.commit(workbook.prepare({ operationId: "refresh-compact", baseRevision: workbook.revision, commands: [
      { name: "setCells", target: parseWorkbookRange(outline.source.sheetId, "N2"), params: { value: Number(cache.records[0]![3]) + 10 } },
      { name: "refreshPivotTable", target, params: { id } }
    ] }).id);
    expect(workbook.readCell({ sheetId, row: 11, column: 7 }).result).toMatchObject({ value: 220 });
    const written = file.write(workbook.snapshot());
    const parts = unzipSync(written);
    const definition = Object.keys(parts).filter(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))
      .map(path => strFromU8(parts[path]!)).find(text => text.includes('name="OutlineQuarter"'))!;
    expect(definition).toContain('compact="1"');
    expect(definition).toContain('firstDataCol="1"');
    expect(definition).toContain('fillDownLabelsDefault="1"');
    expect(strFromU8(parts["xl/styles.xml"]!)).toMatch(/<alignment[^>]*indent="1"/u);
    const saved = openXlsx("Reopened report", written);
    expect(saved.restrictions).toEqual([]);
    expect(saved.snapshot.pivotTables?.find(table => table.name === name)?.reportLayout).toEqual({ form: "compact", repeatLabels: true });
    await workbook.undo("undo-refresh");
    await workbook.undo("undo-layout");
    expect(workbook.readCell({ sheetId, row: 6, column: 0 }).result).toMatchObject({ value: "Q1" });
    expect(workbook.readFormat({ sheetId, row: 6, column: 0 }).indent).toBeUndefined();
  } finally { await workbook.close(); }
});

it("reads and rewrites WPS row and column groups with native fold state", async () => {
  const bytes = readFileSync(new URL("../../../test/fixtures/wps-pivot-collapsed-groups.xlsx", import.meta.url));
  const file = openXlsx("Folded report", bytes);
  expect(file.restrictions).toEqual([]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const report = workbook.pivotTables()[0]!;
    const { id, output: { sheetId } } = report;
    const target = parseWorkbookRange(sheetId, "A3");
    expect(report).toMatchObject({ output: parseWorkbookRange(sheetId, "A3:G10"), showExpandCollapse: false,
      reportLayout: { form: "tabular", repeatLabels: false },
      collapsedItems: [{ field: 0, items: ["华北"] }, { field: 2, items: ["Q1"] }] });
    expect(workbook.readCell({ sheetId, row: 9, column: 2 }).result).toMatchObject({ value: 110 });
    const written = file.write(workbook.snapshot());
    const parts = unzipSync(written);
    const definition = strFromU8(parts["xl/pivotTables/pivotTable1.xml"]!);
    expect(definition).toContain('showDrill="0"');
    expect(definition.match(/sd="0"/gu)).toHaveLength(2);
    expect(openXlsx("Saved folded state", written).snapshot.pivotTables?.[0]).toMatchObject({
      output: report.output, collapsedItems: report.collapsedItems, showExpandCollapse: false
    });
    await workbook.commit(workbook.prepare({ operationId: "open-groups", baseRevision: workbook.revision, commands: [
      { name: "setPivotItemExpanded", target, params: { id, field: 0, expanded: true } },
      { name: "setPivotItemExpanded", target, params: { id, field: 2, item: "Q1", expanded: true } }
    ] }).id);
    expect(workbook.pivotTables()[0]?.output).toEqual(parseWorkbookRange(sheetId, "A3:I12"));
    expect(workbook.readCell({ sheetId, row: 11, column: 4 }).result).toMatchObject({ value: 110 / 3 });
    const reopened = openXlsx("Expanded result", file.write(workbook.snapshot()));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]?.collapsedItems).toBeUndefined();
    expect(reopened.snapshot.pivotTables?.[0]?.showExpandCollapse).toBe(false);
  } finally { await workbook.close(); }
});

it("edits native WPS separators and captions without changing cached records", async () => {
  const bytes = readFileSync(new URL("../../../test/fixtures/wps-pivot-result-presentation.xlsx", import.meta.url));
  const original = openXlsx("Report display samples", bytes);
  expect(original.restrictions).toEqual([]);
  const workbook = await openWorkbook(original.snapshot, { appearance: original.appearance });
  try {
    const table = workbook.pivotTables().find(table => table.name === "ReviewQuarter")!;
    const groups = workbook.pivotTables().find(table => table.name === "BlankAfterGroups")!;
    const { sheetId } = table.output;
    const target = parseWorkbookRange(sheetId, "A3");
    const presentation = { blankRows: true, empty: { enabled: true, text: "待补" }, error: { enabled: true, text: "需核对" } };
    expect(table.output).toEqual(parseWorkbookRange(sheetId, "A3:P15"));
    expect(table.reportPresentation).toEqual(presentation);
    expect(workbook.readCell({ sheetId, row: 6, column: 2 }).result).toMatchObject({ value: "待补" });
    expect(workbook.readCell({ sheetId, row: 6, column: 3 }).result).toMatchObject({ value: "需核对" });
    expect(workbook.readCell({ sheetId, row: 9, column: 3 }).input).toBeNull();
    expect(workbook.readCell({ sheetId: groups.output.sheetId, row: 8, column: 4 }).result).toMatchObject({ value: 0 });
    expect(groups.reportPresentation).toEqual({
      blankRows: true, empty: { enabled: true, text: "00" }, error: { enabled: true, text: "" }
    });

    const { id, name, rowFields, columnFields, values, filters } = table;
    await workbook.commit(workbook.prepare({ operationId: "reveal-native-results", baseRevision: workbook.revision,
      commands: [{ name: "setPivotTable", target, params: { id, name, rowFields, columnFields, values, filters,
        source: { sheetId: table.source.sheetId, range: "K1:O7" }, reportPresentation: { blankRows: false,
          empty: { enabled: false, text: "待补" }, error: { enabled: false, text: "需核对" } } } }]
    }).id);
    expect(workbook.pivotTables()[0]?.output).toEqual(parseWorkbookRange(sheetId, "A3:P13"));
    expect(workbook.readCell({ sheetId, row: 6, column: 2 }).result).toMatchObject({ value: 0 });
    expect(workbook.readCell({ sheetId, row: 6, column: 3 }).result).toEqual({ status: "error", code: "#DIV/0!" });
    expect(workbook.readCell({ sheetId, row: 14, column: 14 }).input).toBeNull();
    const { name: groupName, id: groupId, rowFields: groupRows, columnFields: groupColumns } = groups;
    await workbook.commit(workbook.prepare({ operationId: "remove-unused-calculated-field", baseRevision: workbook.revision,
      commands: [{ name: "setPivotTable", target: parseWorkbookRange(groups.output.sheetId, "A3"), params: {
        id: groupId, name: groupName, rowFields: groupRows, columnFields: groupColumns, values: groups.values, filters: groups.filters,
        source: { sheetId: groups.source.sheetId, range: "K1:O7" }, calculatedFields: [],
        reportPresentation: { blankRows: [{ field: 4 }, { field: 2 }] }
      } }]
    }).id);
    const written = original.write(workbook.snapshot());
    const parts = unzipSync(written);
    const definition = Object.keys(parts).filter(path => /^xl\/pivotTables\/pivotTable\d+\.xml$/u.test(path))
      .map(path => strFromU8(parts[path]!)).find(text => text.includes('name="ReviewQuarter"'));
    expect(definition).toContain('showMissing="0"');
    expect(definition).toContain('errorCaption="需核对"');
    expect(definition).not.toContain('t="blank"');
    const reopened = openXlsx("Saved report display samples", written);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]?.cache).toEqual(original.snapshot.pivotTables?.[0]?.cache);
    expect(reopened.snapshot.pivotTables?.[1]?.reportPresentation).toEqual({
      ...groups.reportPresentation, blankRows: [{ field: 2 }, { field: 4 }]
    });
    expect(reopened.snapshot.pivotTables?.[1]?.calculatedFields).toBeUndefined();
    await workbook.undo("undo-calculated-field-removal");
    await workbook.undo("undo-presentation");
    expect(workbook.pivotTables()[0]?.reportPresentation).toEqual(presentation);
    expect(workbook.pivotTables()[0]?.output).toEqual(table.output);
  } finally { await workbook.close(); }
});

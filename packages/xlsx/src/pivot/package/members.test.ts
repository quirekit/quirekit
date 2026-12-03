import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, workbookDateSerial, type WorkbookCommandCall, type WorkbookSession } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const fixture = new URL("../../../test/fixtures/native-pivot-member-groups.xlsx", import.meta.url);

/** @param workbook - Open session. @param commands - One atomic batch. @returns Published receipt. */
function edit(workbook: WorkbookSession, ...commands: WorkbookCommandCall[]) {
  const baseRevision = workbook.revision;
  return workbook.commit(workbook.prepare({ baseRevision, operationId: "member-group-" + baseRevision, commands }).id);
}

it("loads different group aliases on two WPS reports that originally shared one native cache", () => {
  const file = openXlsx("City members.xlsx", readFileSync(fixture));
  expect(file.restrictions).toEqual([]);
  const totals = file.snapshot.pivotTables?.find(table => table.name === "CityTotals");
  const mirror = file.snapshot.pivotTables?.find(table => table.name === "CityMirror");
  expect(totals).toMatchObject({ rowFields: [0], memberGroups: [{ field: 0, caption: "City2", groups: [
    { name: "South", members: ["Shenzhen", "Guangzhou"] }, { name: "East", members: ["Hangzhou", "Nanjing"] }
  ] }], cache: { fields: ["City", "Amount"] } });
  expect(mirror?.memberGroups?.[0]?.groups.map(({ name }) => name)).toEqual(["数据组1", "数据组2"]);
  expect(file.snapshot.sheets[1]!.cells).toEqual(expect.arrayContaining([
    { row: 1, column: 0, input: { kind: "value", value: "South" } },
    { row: 1, column: 7, input: { kind: "value", value: "数据组1" } },
    { row: 7, column: 9, input: { kind: "value", value: 635 } }
  ]));
});

it("preserves groups and raw source types through native export, refresh and reappearance of a configured member", async () => {
  const file = openXlsx("City members.xlsx", readFileSync(fixture));
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const pivot = workbook.pivotTables().find(table => table.name === "CityTotals")!;
    const report = pivot.output.sheetId, sales = pivot.source.sheetId;
    const group = pivot.memberGroups![0]!;
    const { field, caption, groups } = group;
    const sourceCell = parseWorkbookRange(sales, "A3");
    const target = parseWorkbookRange(report, "A1");
    await edit(workbook, { name: "setPivotTable", target, params: {
      id: pivot.id, name: pivot.name, source: { sheetId: sales, range: "A1:B8" }, rowFields: [0], columnFields: [],
      memberGroups: [{ field, caption, groups, showMembers: false }], filters: [], values: pivot.values
    } }, { name: "setCells", target: sourceCell, params: { value: "Suzhou" } },
    { name: "refreshPivotTable", target, params: { id: pivot.id } });
    expect(workbook.readCell({ sheetId: report, row: 1, column: 1 }).input).toEqual({ kind: "value", value: 15 });
    const bytes = file.write(workbook.snapshot());
    const parts = unzipSync(bytes);
    const caches = Object.keys(parts).filter(path => /^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/u.test(path));
    const xml = caches.map(path => strFromU8(parts[path]!)).find(text => text.includes('v="Suzhou"'))!;
    expect(xml).toContain('<discretePr count="7">');
    expect(xml).toContain('<s v="Guangzhou"/>');
    expect(xml).toContain('<s v="South"/>');
    const reopened = openXlsx("Refreshed.xlsx", bytes);
    expect(reopened.restrictions).toEqual([]);
    const preserved = reopened.snapshot.pivotTables?.find(table => table.name === pivot.name)!;
    expect(preserved.memberGroups).toMatchObject([{ field, caption, showMembers: false, groups: [
      { name: "South", members: ["Shenzhen", "Guangzhou"] }, { name: "East", members: ["Hangzhou", "Nanjing"] }
    ] }]);
    expect(preserved.cache.records[1]).toEqual(["Suzhou", 20]);

    const restored = await openWorkbook(reopened.snapshot, { appearance: reopened.appearance });
    try {
      await edit(restored, { name: "setCells", target: parseWorkbookRange(preserved.source.sheetId, "A3"), params: { value: "Guangzhou" } },
        { name: "refreshPivotTable", target: preserved.output, params: { id: preserved.id } });
      expect(restored.readCell({ sheetId: preserved.output.sheetId, row: 1, column: 1 }).input).toEqual({ kind: "value", value: 35 });
      expect(restored.readCell({ sheetId: preserved.output.sheetId, row: 5, column: 1 }).input).toEqual({ kind: "value", value: 635 });
    } finally { await restored.close(); }
  } finally { await workbook.close(); }
});

it("roundtrips member groups on columns beside calendar rows and the Values label", async () => {
  const november = workbookDateSerial(2026, 11, 1, "1900");
  const rows = [["Booked", "City", "Amount"], [november, "Shenzhen", 10], [november + 1, "Guangzhou", 20],
    [november + 30, "Beijing", 40]];
  const workbook = await openWorkbook({ id: "calendar-cities", version: 1, revision: 0, name: "Calendar and cities", sheets: [
    { id: "sales", name: "Sales", cells: rows.flatMap((row, index) => row.map((value, column) => ({
      row: index, column, input: { kind: "value", value }
    }))), formats: rows.slice(1).map((_, index) => ({ row: index + 1, column: 0, format: { numberFormat: "yyyy-mm-dd" } })) },
    { id: "report", name: "Report", cells: [] }
  ] });
  try {
    const member = { field: 1, caption: "Market", groups: [{ name: "South", members: ["Shenzhen", "Guangzhou"] }] };
    const valuesAxis = { axis: "column", position: 0 };
    await edit(workbook, { name: "setPivotTable", target: parseWorkbookRange("report", "A1"), params: {
      name: "CityDates", source: { sheetId: "sales", range: "A1:C4" }, rowFields: [0], columnFields: [1],
      dateGroups: [{ field: 0, units: ["years", "months"] }], memberGroups: [member], filters: [], valuesAxis,
      values: [{ field: 2, aggregate: "sum" }, { field: 2, aggregate: "count" }]
    } });
    const first = workbook.snapshot();
    const reopened = openXlsx("Calendar and cities.xlsx", createXlsx(first));
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.[0]).toMatchObject({
      rowFields: [0], columnFields: [1], dateGroups: [{ field: 0, units: ["years", "months"] }],
      memberGroups: [member], valuesAxis, cache: { records: rows.slice(1) }
    });
    expect(reopened.snapshot.sheets[1]!.cells).toEqual(first.sheets[1]!.cells);
  } finally { await workbook.close(); }
});

it("retains the exact workbook when a discrete group index is out of bounds", () => {
  const parts = unzipSync(readFileSync(fixture));
  const path = "xl/pivotCache/pivotCacheDefinition1.xml";
  const cache = strFromU8(parts[path]!);
  const broken = cache.replace('<discretePr count="6"><x v="0"/>', '<discretePr count="6"><x v="6"/>');
  expect(broken).not.toBe(cache);
  parts[path] = strToU8(broken);
  const bytes = zipSync(parts);
  const file = openXlsx("Invalid member index.xlsx", bytes);
  expect(file.restrictions).toContain("未支持的数据透视表、缓存或工作表关系");
  expect(file.snapshot.pivotTables).toBeUndefined();
  expect(file.write(file.snapshot)).toEqual(bytes);
});

it("rebuilds the two levels of discrete grouping saved by WPS and writes their original-source mappings", async () => {
  const fixture = new URL("../../../test/fixtures/native-pivot-nested-member-groups.xlsx", import.meta.url);
  const file = openXlsx("Nested cities.xlsx", readFileSync(fixture));
  expect(file.restrictions).toEqual([]);
  const totals = file.snapshot.pivotTables?.find(table => table.name === "CityTotals")!;
  const mirror = file.snapshot.pivotTables?.find(table => table.name === "CityMirror")!;
  const coastal = { name: "数据组3", members: ["Shenzhen", "Guangzhou", "Hangzhou", "Nanjing"] };
  expect(totals).toMatchObject({ rowFields: [0], memberGroups: [{ field: 0, caption: "City2", groups: [
    { name: "South", members: ["Shenzhen", "Guangzhou"] }, { name: "East", members: ["Hangzhou", "Nanjing"] }
  ], parents: [{ caption: "City3", groups: [coastal] }] }] });
  expect(mirror.memberGroups?.[0]?.groups.map(({ name }) => name)).toEqual(["数据组1", "数据组2"]);
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    const target = parseWorkbookRange(totals.output.sheetId, "A1");
    await edit(workbook, { name: "setPivotItemExpanded", target,
      params: { id: totals.id, field: 0, level: "members", memberLevel: 2, item: coastal.name, expanded: false } });
    expect(workbook.readCell({ sheetId: target.sheetId, row: 1, column: 3 }).input).toEqual({ kind: "value", value: 155 });
    const filter = { kind: "members", mode: "include", items: [coastal.name] };
    await edit(workbook, { name: "setPivotFieldSettings", target,
      params: { id: totals.id, field: 0, level: "members", memberLevel: 2, filter } });
    expect(workbook.readCell({ sheetId: target.sheetId, row: 2, column: 3 }).input).toEqual({ kind: "value", value: 155 });
    const bytes = file.write(workbook.snapshot());
    const parts = unzipSync(bytes);
    const xml = Object.keys(parts).filter(path => /^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/u.test(path))
      .map(path => strFromU8(parts[path]!)).find(xml => xml.includes("City3"))!;
    expect(xml).toContain('<fieldGroup par="2"/>');
    expect(xml).toMatch(/<fieldGroup (?:base="0" par="3"|par="3" base="0")>/u);
    const reopened = openXlsx("Collapsed cities.xlsx", bytes);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.pivotTables?.find(table => table.name === totals.name)).toMatchObject({
      memberGroups: totals.memberGroups, collapsedItems: [{ field: 0, level: "members", memberLevel: 2, items: [coastal.name] }],
      fieldSettings: [{ field: 0, level: "members", memberLevel: 2, filter }]
    });
    expect(reopened.snapshot.sheets[1]!.cells).toEqual(workbook.snapshot().sheets[1]!.cells);
  } finally { await workbook.close(); }
});

it.each([
  ['<fieldGroup base="0"><discretePr', '<fieldGroup base="0" par="2"><discretePr'],
  ['<discretePr count="6"><x v="0"/><x v="0"/><x v="0"/>', '<discretePr count="6"><x v="1"/><x v="0"/><x v="0"/>']
] as const)("preserves the original XLSX when a higher grouping link or allocation is invalid", (before, after) => {
  const fixture = new URL("../../../test/fixtures/native-pivot-nested-member-groups.xlsx", import.meta.url);
  const parts = unzipSync(readFileSync(fixture));
  const path = "xl/pivotCache/pivotCacheDefinition1.xml";
  const cache = strFromU8(parts[path]!);
  const broken = cache.replace(before, after);
  expect(broken).not.toBe(cache);
  parts[path] = strToU8(broken);
  const bytes = zipSync(parts);
  const file = openXlsx("Broken grouping hierarchy.xlsx", bytes);
  expect(file.restrictions).toContain("未支持的数据透视表、缓存或工作表关系");
  expect(file.write(file.snapshot)).toEqual(bytes);
});

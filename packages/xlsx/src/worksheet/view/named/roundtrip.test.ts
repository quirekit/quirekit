import { openWorkbook, parseWorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../../index";
import { xlsxFilterUidNs, xlsxTableColumnUidNs } from "../../../opc/revision";
import { xlsxNamedViewContentType, xlsxNamedViewNs, xlsxNamedViewRelationship } from "./xml";

const id = "00000000-0000-4000-8000-000000000abc";
const source: WorkbookSnapshot = { version: 1, revision: 0, id: "stock", name: "Stock", sheets: [{
  id: "sheet", name: "Stock", cells: [
    { row: 0, column: 0, input: { kind: "value", value: "Status" } },
    { row: 1, column: 0, input: { kind: "value", value: "Open" } },
    { row: 2, column: 0, input: { kind: "value", value: "Paid" } },
    { row: 0, column: 2, input: { kind: "value", value: "Amount" } },
    { row: 1, column: 2, input: { kind: "value", value: 25 } },
    { row: 2, column: 2, input: { kind: "value", value: 16 } }
  ], autoFilter: { range: parseWorkbookRange("sheet", "A1:A3"), columns: [], hiddenRows: [] }
}], structuredTables: [{ id: "money", name: "Amounts", range: parseWorkbookRange("sheet", "C1:C3"), header: true,
  totals: false, columns: ["Amount"], showFilter: true }] };
const sheetPath = "xl/worksheets/sheet1.xml";
const relPath = "xl/worksheets/_rels/sheet1.xml.rels";
const namedPath = "xl/namedSheetViews/namedSheetView1.xml";
const independentView = { id, name: "Open & billed", filters: [
  { range: { startRow: 0, endRow: 2, startColumn: 0, endColumn: 0 },
    columns: [{ column: 0, rule: { kind: "values" as const, values: ["Open"], blanks: false } }],
    sort: { keys: [{ column: "A", direction: "desc" as const, customList: ["Open", "Paid"] }], caseSensitive: true, sortMethod: "stroke" as const } },
  { tableId: "money", range: { startRow: 0, endRow: 2, startColumn: 2, endColumn: 2 },
    columns: [{ column: 2, rule: { kind: "color" as const, source: "fill" as const, color: "#FFAA33" } }],
    sort: { keys: [
      { column: "C", source: "fill" as const, color: null, position: "first" as const },
      { column: "C", icon: { set: "3Stars" as const, index: 1 }, position: "last" as const },
      { column: "C", icon: null, position: "first" as const },
      { column: "C", direction: "asc" as const }
    ] } }
] };

it("writes an implicit view part for ordinary and table scopes without changing shared filter rows", async () => {
  const workbook = await openWorkbook(source);
  try {
    const seed = workbook.snapshot();
    const view = { ...workbook.worksheetView("sheet"), namedViews: [independentView] };
    const xlsx = createXlsx({ ...seed, sheets: [{ ...seed.sheets[0]!, view }] });
    const parts = unzipSync(xlsx);
    const named = strFromU8(parts[namedPath]!);
    expect(named).toContain(`xmlns:xnsv="${xlsxNamedViewNs}"`);
    expect(named).toContain('tableId="0"');
    expect(named).toContain('tableId="1"');
    expect(named).toContain('ref="C1:C3"');
    expect(named).toContain("<xnsv:dxf>");
    expect(named).toContain('rgb="FFFFAA33"');
    expect(named).toContain('<xnsv:sortRules caseSensitive="1" sortMethod="stroke">');
    expect(named).toMatch(/<xnsv:sortCondition[^>]*ref="A2:A3"[^>]*customList="Open,Paid"/u);
    expect(named).toContain('iconSet="3Stars"');
    expect(strFromU8(parts[sheetPath]!)).not.toContain('hidden="1"');
    expect(strFromU8(parts[relPath]!)).toContain(xlsxNamedViewRelationship);
    expect(strFromU8(parts["[Content_Types].xml"]!)).toContain(xlsxNamedViewContentType);

    const file = openXlsx("Native views", xlsx);
    const sheet = file.snapshot.sheets[0]!;
    expect(file.restrictions).toEqual([]);
    expect(sheet.view?.namedViews).toEqual([{ ...independentView, filters: [
      independentView.filters[0], { ...independentView.filters[1], tableId: file.snapshot.structuredTables![0]!.id }
    ] }]);
    const reopened = await openWorkbook(file.snapshot, { appearance: file.appearance });
    try {
      const candidate = reopened.prepare({ baseRevision: reopened.revision, operationId: "delete-view", commands: [
        { name: "setWorksheetNamedView", target: parseWorkbookRange(sheet.id, "A1"), params: { action: "delete", id } }
      ] });
      await reopened.commit(candidate.id);
      const removed = unzipSync(file.write(reopened.snapshot()));
      expect(removed[namedPath]).toBeUndefined();
      expect(strFromU8(removed[relPath]!)).not.toContain(xlsxNamedViewRelationship);
      expect(removed[sheetPath]).toEqual(parts[sheetPath]);
      expect(openXlsx("Removed", zipSync(removed)).restrictions).toEqual([]);
    } finally { await reopened.close(); }
  } finally { await workbook.close(); }
});

it("preserves a native view with rich sort rules as an opaque part under the existing file restrictions", () => {
  const parts = unzipSync(createXlsx({ ...source, sheets: [{ ...source.sheets[0]!, view: {
    freeze: { rows: 0, columns: 0 }, showGridlines: true, showHeadings: true, zoomPercent: 100, namedViews: [independentView]
  } }] }));
  parts[namedPath] = strToU8(strFromU8(parts[namedPath]!).replace("<xnsv:sortRule colId=\"0\">",
    "<xnsv:sortRule colId=\"0\"><xnsv:richSortCondition/>"));
  const bytes = zipSync(parts);
  const file = openXlsx("Preserved", bytes);
  expect(file.restrictions).toContain("命名工作表视图包含暂未支持的规则");
  expect(file.snapshot.sheets[0]?.view?.namedViews).toBeUndefined();
  expect(file.write(file.snapshot)).toEqual(bytes);
});

it("reconciles Excel filter and column UIDs ahead of the fallback numeric IDs", async () => {
  const parts = unzipSync(createXlsx(source));
  const filterId = "{14411C01-C1B3-46DA-8B2F-31C8FC0BDC54}";
  const columnId = "{49FB4CAB-3DD8-4E18-90EC-78533BE777B5}";
  const tablePath = "xl/tables/table1.xml";
  const sheetRels = `<Relationship Id="rId22" Type="${xlsxNamedViewRelationship}" Target="../namedSheetViews/namedSheetView1.xml"/>`;
  parts[tablePath] = strToU8(strFromU8(parts[tablePath]!).replace("<table ", `<table xmlns:xr="${xlsxFilterUidNs}" xmlns:xr3="${xlsxTableColumnUidNs}" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="xr xr3" `)
    .replace("<autoFilter ", `<autoFilter xr:uid="${filterId}" `).replace("<tableColumn ", `<tableColumn xr3:uid="${columnId}" `));
  parts[relPath] = strToU8(strFromU8(parts[relPath]!).replace("</Relationships>", sheetRels + "</Relationships>"));
  parts["[Content_Types].xml"] = strToU8(strFromU8(parts["[Content_Types].xml"]!).replace("</Types>",
    `<Override PartName="/${namedPath}" ContentType="${xlsxNamedViewContentType}"/></Types>`));
  parts[namedPath] = strToU8(`<namedSheetViews xmlns="${xlsxNamedViewNs}" xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <namedSheetView name="Billed" id="{${id.toUpperCase()}}">
      <nsvFilter filterId="${filterId}" tableId="999" ref="A9:B63">
        <columnFilter id="${columnId}" colId="9">
          <filter colId="9"><x:customFilters><x:customFilter operator="greaterThan" val="20"/></x:customFilters></filter>
        </columnFilter>
        <sortRules>
          <sortRule id="${columnId}" colId="9"><sortCondition ref="J2:J20" descending="1"/></sortRule>
        </sortRules>
      </nsvFilter>
    </namedSheetView>
  </namedSheetViews>`);
  const file = openXlsx("Native revision identifiers", zipSync(parts));
  expect(file.restrictions).toEqual([]);
  const table = file.snapshot.structuredTables![0]!;
  const workbook = await openWorkbook(file.snapshot, { appearance: file.appearance });
  try {
    expect(workbook.worksheetView(table.range.sheetId).namedViews).toMatchObject([{ name: "Billed", filters: [{
      tableId: table.id, range: { startRow: 0, endRow: 2, startColumn: 2, endColumn: 2 },
      columns: [{ column: 2, rule: { kind: "custom", conditions: [{ operator: "gt", value: "20" }] } }],
      sort: { keys: [{ column: "C", direction: "desc" }] }
    }] }]);
    const candidate = workbook.prepare({ operationId: "update-table-filter", baseRevision: workbook.revision,
      commands: [{ name: "setStructuredTableFilter", target: table.range, params: { id: table.id, columns: [
        { column: "C", rule: { kind: "values", values: ["25"], blanks: false } }
      ] } }] });
    await workbook.commit(candidate.id);
    const rewritten = file.write(workbook.snapshot());
    const after = unzipSync(rewritten);
    expect(after[namedPath]).toEqual(parts[namedPath]);
    expect(strFromU8(after[tablePath]!)).toContain(`xr:uid="${filterId}"`);
    expect(openXlsx("Updated owner", rewritten).snapshot.sheets[0]?.view?.namedViews).toEqual(workbook.worksheetView(table.range.sheetId).namedViews);
  } finally { await workbook.close(); }
});

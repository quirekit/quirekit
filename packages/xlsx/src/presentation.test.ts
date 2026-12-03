import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { createXlsx, openXlsx } from "./index";
import { packageRelationshipNs, relationshipNs, spreadNs } from "./opc/xml";

const drawingNs = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing";
const drawingMainNs = "http://schemas.openxmlformats.org/drawingml/2006/main";
const chartNs = "http://schemas.openxmlformats.org/drawingml/2006/chart";
const sheetPath = "xl/worksheets/sheet1.xml";
const workbookRels = "xl/_rels/workbook.xml.rels";

/** @param id - Source relationship ID. @param type - Relationship kind. @param target - Relative part path.
 * @returns Test relationship in a conventional OPC document. */
function relationship(id: string, type: string, target: string): string {
  return `<Relationship Id="${id}" Type="${relationshipNs}/${type}" Target="${target}"/>`;
}

/** @param relationships - Serialized relationship children. @returns Complete OPC relationship part. */
function rels(relationships: string): Uint8Array {
  return strToU8(`<Relationships xmlns="${packageRelationshipNs}">${relationships}</Relationships>`);
}

/** @param dateSystem - Native workbook calendar for the fixture. @returns Minimal workbook package with a direct editing checkpoint. */
function workbookParts(dateSystem: "1900" | "1904" = "1900"): Record<string, Uint8Array> {
  return unzipSync(createXlsx({
    version: 1, revision: 0, id: "book", name: "报表", dateSystem,
    sheets: [{ id: "report", name: "报表", cells: [] }]
  }));
}

/** @param dateSystem - Native workbook calendar. @returns A package with a source date display style. */
function dateWorkbookParts(dateSystem: "1900" | "1904"): Record<string, Uint8Array> {
  const parts = workbookParts(dateSystem);
  parts[workbookRels] = strToU8(strFromU8(parts[workbookRels]!).replace("</Relationships>",
    relationship("dateStyles", "styles", "styles.xml") + "</Relationships>"));
  parts["xl/styles.xml"] = strToU8(`<styleSheet xmlns="${spreadNs}">
    <numFmts count="1"><numFmt numFmtId="164" formatCode="mm/dd/yy"/></numFmts>
    <cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs>
  </styleSheet>`);
  return parts;
}

describe("XLSX imported presentation", () => {
  it.each([["1900", 46328], ["1904", 44866]] as const)("projects ISO dates using the %s epoch and keeps the original XML", (system, serial) => {
    const parts = dateWorkbookParts(system);
    parts[sheetPath] = strToU8(`<worksheet xmlns="${spreadNs}"><sheetData><row r="1">
      <c r="A1" s="1" t="d"><v>2026-11-02T00:00:00.000Z</v></c>
      <c r="B1" t="d"><v>2026-11-02T12:00:00.250</v></c>
      <c r="C1" t="d"><v>2026-11-02</v></c>
      <c r="D1" t="d"><v>2026-02-30</v></c>
      <c r="E1" t="d"><v>2026-11-02T00:00:00+08:00</v></c>
      <c r="F1" t="str"><v>2026-11-02</v></c>
    </row></sheetData></worksheet>`);
    const bytes = zipSync(parts);
    const file = openXlsx("Dates", bytes);
    const sheet = file.snapshot.sheets[0]!;
    expect(file.snapshot.dateSystem).toBe(system);
    expect(sheet.cells.map(({ input }) => input)).toEqual([
      { kind: "value", value: serial }, { kind: "value", value: serial + 0.5 + 0.25 / 86_400 },
      { kind: "value", value: serial }, { kind: "value", value: "2026-02-30" },
      { kind: "value", value: "2026-11-02T00:00:00+08:00" }, { kind: "value", value: "2026-11-02" }
    ]);
    const styleId = file.appearance.sheets.get(sheet.id)?.cellStyles[0]?.[0];
    expect(file.appearance.styles[styleId!]?.numberFormat).toBe("mm/dd/yy");
    expect(file.restrictions).toContain("原生日期或错误常量");
    expect(file.write(file.snapshot)).toEqual(bytes);
  });

  it.each([["1900", 46328], ["1904", 44866]] as const)("edits ISO dates and retains manual date caches in the %s calendar", (system, serial) => {
    const parts = dateWorkbookParts(system);
    const workbookPath = "xl/workbook.xml";
    parts[workbookPath] = strToU8(strFromU8(parts[workbookPath]!).replace('<calcPr fullCalcOnLoad="1"',
      '<calcPr calcMode="manual" calcCompleted="1" fullCalcOnLoad="0"'));
    parts[sheetPath] = strToU8(`<worksheet xmlns="${spreadNs}"><sheetData><row r="1">
      <c r="A1" s="1" t="d"><v>2026-11-02</v></c>
      <c r="B1" s="1" t="d"><f>C1+1</f><v>2026-11-03T12:00:00.250</v></c>
      <c r="C1" s="1" t="d"><v>2026-11-02T12:00:00.250Z</v></c>
    </row></sheetData></worksheet>`);
    const bytes = zipSync(parts);
    const file = openXlsx("Native dates", bytes);
    const { snapshot } = file;
    const sheet = snapshot.sheets[0]!;
    const expectedCache = { status: "value", value: serial + 1 + 43_200.25 / 86_400 };
    expect(file.restrictions).toEqual([]);
    expect(snapshot.formulaPendingRevision).toBeUndefined();
    expect(snapshot.formulaResults).toEqual([{ sheetId: sheet.id, row: 0, column: 1, result: expectedCache }]);
    expect(file.write(snapshot)).toEqual(bytes);

    const changed = { ...sheet.cells[0]!, input: { kind: "value" as const, value: serial + 7 } };
    const output = file.write({ ...snapshot, revision: 1, sheets: [{ ...sheet, cells: [changed, ...sheet.cells.slice(1)] }] });
    const savedParts = unzipSync(output);
    const xml = strFromU8(savedParts[sheetPath]!);
    expect(xml).toContain(`<c r="A1" s="1"><v>${serial + 7}</v></c>`);
    expect(xml).toContain(`<c r="C1" s="1" t="d"><v>2026-11-02T12:00:00.250Z</v></c>`);
    expect(savedParts["xl/styles.xml"]).toEqual(parts["xl/styles.xml"]);

    const reopened = openXlsx("Native dates", output);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.dateSystem).toBe(system);
    expect(reopened.snapshot.formulaResults?.[0]?.result).toEqual(expectedCache);
    expect(reopened.snapshot.sheets[0]?.cells[0]).toEqual(changed);
  });

  it("retains shared styles, styled blanks and source geometry independently of workbook data", () => {
    const parts = workbookParts();
    parts[workbookRels] = strToU8(strFromU8(parts[workbookRels]!).replace("</Relationships>",
      relationship("customStyles", "styles", "formats/native.xml") + relationship("customTheme", "theme", "theme/custom.xml") + "</Relationships>"));
    parts["xl/formats/native.xml"] = strToU8(`<styleSheet xmlns="${spreadNs}">
      <fonts><font><sz val="11"/><name val="Calibri"/></font><font><sz val="16"/><name val="Arial"/><b/><color theme="1" tint="0.4"/></font></fonts>
      <fills><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor theme="4"/></patternFill></fill></fills>
      <borders><border/><border><bottom style="thin"><color indexed="17"/></bottom></border></borders>
      <cellStyleXfs><xf fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs><xf xfId="0"/><xf xfId="0" fontId="1" fillId="1" borderId="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs>
      <cellStyles><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    </styleSheet>`);
    parts["xl/theme/custom.xml"] = strToU8(`<a:theme xmlns:a="${drawingMainNs}"><a:themeElements><a:clrScheme>
      <a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>
      <a:accent1><a:srgbClr val="336699"/></a:accent1>
    </a:clrScheme></a:themeElements></a:theme>`);
    parts[sheetPath] = strToU8(`<worksheet xmlns="${spreadNs}">
      <sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>
      <sheetFormatPr defaultColWidth="12.5" defaultRowHeight="30"/>
      <cols><col min="2" max="4" width="18"/><col min="5" max="5" width="10" hidden="1"/></cols>
      <sheetData><row r="1" ht="36"><c r="A1" s="1" t="inlineStr"><is><t>月度合计</t></is></c><c r="B1" s="1"/></row></sheetData>
      <mergeCells><mergeCell ref="A1:B1"/></mergeCells>
    </worksheet>`);
    const bytes = zipSync(parts);
    const file = openXlsx("报表", bytes);
    const sheet = file.snapshot.sheets[0]!;
    expect(sheet.cells).toEqual([{ row: 0, column: 0, input: { kind: "value", value: "月度合计" } }]);
    expect(file.appearance.normal).toMatchObject({ fontFamily: "Calibri", fontSize: 11 });
    expect(file.appearance.styles[1]).toMatchObject({
      fontFamily: "Arial", fontSize: 16, bold: true, color: "#666666", background: "#336699",
      horizontal: "center", vertical: "center", borders: { bottom: { stroke: "thin", color: "#008000" } }
    });
    const view = file.appearance.sheets.get(sheet.id)!;
    expect(view).toMatchObject({
      defaultColumnWidth: 12.5, defaultRowHeight: 40, showGridlines: false,
      cellStyles: { 0: { 0: 1, 1: 1 } }, columns: [{ first: 1, last: 3, size: 18 }, { first: 4, last: 4, hidden: true }],
      merges: [{ sheetId: sheet.id, startRow: 0, startColumn: 0, endRow: 0, endColumn: 1 }]
    });
    expect(view.rows.get(0)?.size).toBe(48);
    expect(file.write(file.snapshot)).toEqual(bytes);
  });

  it("resolves anchored local chart parts and retains sparse cached points and labels", () => {
    const parts = workbookParts();
    parts[sheetPath] = strToU8(`<worksheet xmlns="${spreadNs}" xmlns:r="${relationshipNs}"><sheetData/><drawing r:id="draw"/></worksheet>`);
    parts["xl/worksheets/_rels/sheet1.xml.rels"] = rels(relationship("draw", "drawing", "../drawings/report.xml"));
    parts["xl/drawings/_rels/report.xml.rels"] = rels(relationship("ring", "chart", "../charts/report.xml"));
    parts["xl/drawings/report.xml"] = strToU8(`<xdr:wsDr xmlns:xdr="${drawingNs}" xmlns:a="${drawingMainNs}" xmlns:c="${chartNs}" xmlns:r="${relationshipNs}">
      <xdr:twoCellAnchor>
        <xdr:from><xdr:col>1</xdr:col><xdr:colOff>9525</xdr:colOff><xdr:row>2</xdr:row><xdr:rowOff>19050</xdr:rowOff></xdr:from>
        <xdr:to><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>8</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
        <xdr:graphicFrame><a:graphic><a:graphicData uri="${chartNs}"><c:chart r:id="ring"/></a:graphicData></a:graphic></xdr:graphicFrame>
      </xdr:twoCellAnchor>
    </xdr:wsDr>`);
    parts["xl/charts/report.xml"] = strToU8(`<c:chartSpace xmlns:c="${chartNs}"><c:chart><c:plotArea><c:doughnutChart>
      <c:ser>
        <c:tx><c:v>年度合计</c:v></c:tx>
        <c:cat><c:strRef><c:f>'报表'!$A$1:$A$3</c:f><c:strCache><c:ptCount val="3"/>
          <c:pt idx="2"><c:v>交通</c:v></c:pt><c:pt idx="0"><c:v>餐饮</c:v></c:pt></c:strCache></c:strRef></c:cat>
        <c:val><c:numRef><c:f>报表!B1:B3</c:f><c:numCache><c:ptCount val="3"/>
          <c:pt idx="2"><c:v>0</c:v></c:pt><c:pt idx="0"><c:v>7</c:v></c:pt></c:numCache></c:numRef></c:val>
      </c:ser>
      <c:dLbls><c:showVal val="1"/><c:showCatName val="1"/></c:dLbls>
      <c:holeSize val="50"/>
    </c:doughnutChart></c:plotArea></c:chart></c:chartSpace>`);
    const bytes = zipSync(parts);
    const file = openXlsx("报表", bytes);
    expect(file.charts).toMatchObject([{
      anchor: { sheetId: file.snapshot.sheets[0]!.id, from: { row: 2, column: 1, x: 1, y: 2 }, to: { row: 8, column: 4, x: 0, y: 0 } },
      sources: [
        { role: "categories", range: { sheetId: file.snapshot.sheets[0]!.id, startRow: 0, startColumn: 0, endRow: 2, endColumn: 0 } },
        { role: "values", range: { sheetId: file.snapshot.sheets[0]!.id, startRow: 0, startColumn: 1, endRow: 2, endColumn: 1 } }
      ],
      preview: {
        presentation: { dataLabels: true, legend: "none" },
        plot: { kind: "doughnut", categoryLabels: true, holeRatio: 0.5,
          series: [{ name: "年度合计", categories: ["餐饮", "", "交通"], values: [7, null, 0] }] }
      }
    }]);
    expect(file.restrictions).toContain("绘图或图表");
    expect(file.write(file.snapshot)).toEqual(bytes);
  });
});

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openWorkbook, parseWorkbookRange, workbookChartTypes, type WorkbookSession, type WorkbookSnapshot } from "@quirekit/workbook";
import { expect, it } from "vitest";
import { createXlsx, openXlsx } from "../../index";

const workbookSeed: WorkbookSnapshot = {
  version: 1, id: "book", revision: 0, name: "库存",
  sheets: [
    { id: "report", name: "Report", cells: [] },
    { id: "source", name: "一季度'数据", cells: [
      { row: 0, column: 1, input: { kind: "value", value: "到账<&>" } },
      { row: 1, column: 0, input: { kind: "value", value: "华东" } },
      { row: 2, column: 0, input: { kind: "value", value: "华南" } },
      { row: 3, column: 0, input: { kind: "value", value: "华北" } },
      { row: 1, column: 1, input: { kind: "formula", formula: "=2+3" } },
      { row: 3, column: 1, input: { kind: "value", value: 0 } }
    ] }
  ]
};
const binding = {
  categories: { sheetId: "source", range: "A2:A4" },
  series: [{ nameCell: { sheetId: "source", range: "B1" }, values: { sheetId: "source", range: "B2:B4" } }]
};

/** @param workbook - Workbook being edited. @param name - Installed command. @param params - Chart or sheet edit.
 * @param sheetId - Target sheet. @returns Published edit. */
async function commit(workbook: WorkbookSession, name: string, params: unknown, sheetId: string) {
  return workbook.commit(workbook.prepare({ operationId: name + workbook.revision, baseRevision: workbook.revision,
    commands: [{ name, target: parseWorkbookRange(sheetId, "B3"), params }] }).id);
}

it("writes native chart families with live references, sparse caches, durable identity and a normal reopen", async () => {
  const workbook = await openWorkbook(workbookSeed);
  try {
    for (const type of workbookChartTypes.filter(type => type !== "combination")) {
      const grouping = type === "column" ? "percentStacked" : "standard";
      await commit(workbook, "createChart", { type, grouping, title: `到账 · ${type}`, binding, dataLabels: true }, "report");
    }
    const bytes = createXlsx(workbook.snapshot(), { result: () => ({ status: "value", value: 5 }) });
    const parts = unzipSync(bytes);
    const chart = strFromU8(parts["xl/charts/chart1.xml"]!);
    expect(strFromU8(parts["[Content_Types].xml"]!)).toContain('PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"');
    expect(chart).toContain("'一季度''数据'!$B$2:$B$4");
    expect(chart).toContain("到账&lt;&amp;&gt;");
    expect(chart).toContain('<c:numFmt formatCode="0%" sourceLinked="0"/>');
    expect(strFromU8(parts["xl/charts/chart6.xml"]!)).toContain('<c:showCatName val="1"/>');
    expect(chart).toContain('<c:ptCount val="3"/><c:pt idx="0"><c:v>5</c:v></c:pt><c:pt idx="2"><c:v>0</c:v></c:pt>');
    expect(strFromU8(parts["xl/drawings/drawing1.xml"]!)).toContain(workbook.charts()[0]!.id.toUpperCase());
    const reopened = openXlsx("库存", bytes);
    expect(reopened.restrictions).toEqual([]);
    expect(reopened.snapshot.charts?.map(chart => [chart.id, chart.type, chart.title, chart.grouping]))
      .toEqual(workbook.charts().map(chart => [chart.id, chart.type, chart.title, chart.grouping]));
    expect(reopened.write(reopened.snapshot)).toEqual(bytes);

    const next = await openWorkbook(reopened.snapshot, { calculation: async () => ({
      async apply() {}, close() {}, read: () => ({ status: "value", value: 5 }), translate: formula => formula,
      rewriteWorksheetReferences: formula => formula
    }) });
    try {
      const report = next.worksheets()[0]!.id, data = next.worksheets()[1]!.id;
      await commit(next, "renameWorksheet", { name: "新数据" }, data);
      await commit(next, "updateChart", { id: next.charts()[0]!.id, title: "新标题" }, report);
      const saved = reopened.write(next.snapshot(), { result: () => ({ status: "value", value: 7 }) });
      const changed = unzipSync(saved);
      expect(strFromU8(changed["xl/charts/chart1.xml"]!)).toContain("'新数据'!$B$2:$B$4");
      expect(changed["xl/drawings/drawing1.xml"]).toEqual(parts["xl/drawings/drawing1.xml"]);
      const again = openXlsx("库存", saved);
      expect(again.restrictions).toEqual([]);
      expect(again.snapshot.charts?.[0]?.title).toBe("新标题");
      for (const chart of [...next.charts()]) await commit(next, "deleteChart", { id: chart.id }, report);
      const cleared = unzipSync(reopened.write(next.snapshot()));
      expect(Object.keys(cleared).some(path => path.startsWith("xl/charts/") || path.startsWith("xl/drawings/"))).toBe(false);
      expect(cleared["xl/worksheets/_rels/sheet1.xml.rels"]).toBeUndefined();
      expect(strFromU8(cleared["[Content_Types].xml"]!)).not.toContain("drawingml.");
    } finally { await next.close(); }
  } finally { await workbook.close(); }
});

it("retains unsupported native options and shared drawing references", async () => {
  const workbook = await openWorkbook(workbookSeed);
  try {
    await commit(workbook, "createChart", { type: "line", binding }, "report");
    const normal = unzipSync(createXlsx(workbook.snapshot(), { result: () => ({ status: "value", value: 5 }) }));
    const chartPath = "xl/charts/chart1.xml", drawingPath = "xl/drawings/drawing1.xml";
    const variants = [
      [chartPath, "<c:scaling>", '<c:scaling><c:min val="1"/>'],
      [chartPath, "</c:numCache>", '<c:extLst><c:ext uri="producer-cache"/></c:extLst></c:numCache>'],
      [chartPath, "<c:formatCode>General</c:formatCode>", "<c:formatCode>0.00</c:formatCode>"],
      [drawingPath, "<xdr:clientData/>", '<xdr:clientData><a:extLst/></xdr:clientData>'],
      [drawingPath, "<xdr:colOff>", '<xdr:colOff xmlns:custom="urn:producer" custom:offset="different">'],
      [drawingPath, "<xdr:cNvGraphicFramePr/>", '<xdr:cNvGraphicFramePr custom="unmodeled"/>']
    ] as const;
    for (const [path, source, replacement] of variants) {
      const original = zipSync({ ...normal, [path]: strToU8(strFromU8(normal[path]!).replace(source, replacement)) });
      const file = openXlsx("库存", original);
      expect(file.restrictions, replacement).toContain("绘图或图表");
      expect(file.charts).toHaveLength(1);
      expect(file.write(file.snapshot)).toEqual(original);
    }

    const shared = zipSync({ ...normal, "xl/custom/_rels/other.xml.rels": strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="ref" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="/xl/charts/chart1.xml"/></Relationships>'
    ) });
    const retained = openXlsx("库存", shared);
    expect(retained.snapshot.charts).toBeUndefined();
    expect(retained.restrictions).toContain("绘图关系共用部件或对象数量超限");
    expect(retained.write(retained.snapshot)).toEqual(shared);
  } finally { await workbook.close(); }
});

it("gives a copied worksheet its own drawings and saves it after its last chart is deleted", async () => {
  const workbook = await openWorkbook({ ...workbookSeed, sheets: workbookSeed.sheets.map(sheet => ({
    ...sheet, cells: sheet.cells.filter(({ input }) => input.kind !== "formula")
  })) });
  try {
    await commit(workbook, "createChart", { type: "line", binding }, "report");
    const original = openXlsx("库存", createXlsx(workbook.snapshot()));
    const next = await openWorkbook(original.snapshot);
    try {
      const source = next.worksheets()[0]!.id;
      const copyId = "00000000-0000-4000-8000-000000000100";
      await commit(next, "duplicateWorksheet", { newSheetId: copyId, name: "Copy" }, source);
      const copied = next.charts().find(chart => chart.anchor.sheetId === copyId)!;
      const withBoth = openXlsx("库存", original.write(next.snapshot()));
      expect(withBoth.restrictions).toEqual([]);
      expect(withBoth.snapshot.charts?.map(chart => chart.id)).toEqual(next.charts().map(chart => chart.id));

      await commit(next, "deleteChart", { id: copied.id }, copyId);
      const saved = original.write(next.snapshot());
      const reopened = openXlsx("库存", saved);
      expect(reopened.restrictions).toEqual([]);
      expect(reopened.snapshot.charts).toHaveLength(1);
      expect(reopened.snapshot.charts?.[0]?.anchor.sheetId).toBe(source);
      expect(strFromU8(unzipSync(saved)["xl/worksheets/sheet3.xml"]!)).not.toContain("drawing");
    } finally { await next.close(); }
  } finally { await workbook.close(); }
});

it("writes individually bound combination series and reopens their global order and explicit scales", async () => {
  const workbook = await openWorkbook(workbookSeed);
  try {
    const axes = { primary: { min: 0, max: 300 }, secondary: { min: -0.25, max: 1, format: "0.0%" } };
    await commit(workbook, "createChart", {
      type: "combination", title: "金额与比例", valueAxes: axes, binding: { ...binding, series: [
        { ...binding.series[0], plot: { type: "column", axis: "primary" } },
        { name: "比例", values: { sheetId: "source", range: "C2:C4" }, plot: { type: "line", axis: "secondary" } },
        { name: "预算", values: { sheetId: "source", range: "D2:D4" }, plot: { type: "column", axis: "primary" } }
      ] }
    }, "report");
    const bytes = createXlsx(workbook.snapshot(), { result: () => ({ status: "value", value: 5 }) });
    const parts = unzipSync(bytes);
    const chart = strFromU8(parts["xl/charts/chart1.xml"]!);
    const columnPlot = chart.match(/<c:barChart>.*?<\/c:barChart>/u)![0];
    const linePlot = chart.match(/<c:lineChart>.*?<\/c:lineChart>/u)![0];
    expect([...columnPlot.matchAll(/<c:order val="(\d+)"\/>/gu)].map(match => match[1])).toEqual(["0", "2"]);
    expect(linePlot).toContain('<c:order val="1"/>');
    expect(columnPlot.match(/<a:srgbClr val="([^"]+)"\/>/gu)).toEqual(['<a:srgbClr val="5B9BD5"/>', '<a:srgbClr val="A5A5A5"/>']);
    expect(linePlot).toContain('<a:srgbClr val="ED7D31"/>');
    expect(linePlot).toContain('<c:smooth val="0"/>');
    expect(linePlot).toContain("'一季度''数据'!$C$2:$C$4");
    expect(chart).toContain('<c:axPos val="r"/>');
    expect(chart).toContain('<c:numFmt formatCode="0.0%" sourceLinked="0"/>');
    expect(chart).toContain('<c:min val="-0.25"/>');

    const file = openXlsx("库存", bytes);
    expect(file.restrictions).toEqual([]);
    const original = workbook.charts()[0]!;
    const reopened = file.snapshot.charts?.[0];
    expect(reopened).toMatchObject({ type: "combination", id: original.id, valueAxes: axes });
    expect(reopened?.binding.series.map(series => series.plot)).toEqual(original.binding.series.map(series => series.plot));
    expect(reopened?.binding.series.map(series => series.name ?? series.nameCell?.column)).toEqual([1, "比例", "预算"]);
    expect(file.write(file.snapshot)).toEqual(bytes);

    const editable = await openWorkbook(file.snapshot);
    try {
      const [report, data] = editable.worksheets();
      await commit(editable, "updateChart", { id: original.id, grouping: "stacked", binding: {
        categories: { sheetId: data!.id, range: "A2:A4" },
        series: [
          { values: { sheetId: data!.id, range: "B2:B4" }, plot: { type: "column", axis: "primary" } },
          { values: { sheetId: data!.id, range: "C2:C4" }, plot: { type: "area", axis: "primary" } }
        ]
      } }, report!.id);
      const shared = file.write(editable.snapshot(), { result: () => ({ status: "value", value: 5 }) });
      const sharedChart = strFromU8(unzipSync(shared)["xl/charts/chart1.xml"]!);
      expect(sharedChart).toContain("<c:areaChart>");
      expect(sharedChart.match(/<c:valAx>/gu)).toHaveLength(1);
      expect(openXlsx("同轴", shared).snapshot.charts).toEqual(editable.charts());
    } finally { await editable.close(); }

    const custom = zipSync({ ...parts, "xl/charts/chart1.xml": strToU8(chart.replace("</c:chartSpace>",
      '<c:extLst><c:ext uri="unknown-style"/></c:extLst></c:chartSpace>')) });
    const retained = openXlsx("库存", custom);
    expect(retained.restrictions).toContain("绘图或图表");
    expect(retained.charts[0]?.preview.plot).toMatchObject({ kind: "cartesian", yAxes: [{ max: 300 }, { max: 1 }],
      series: [{ name: "到账<&>" }, { name: "比例" }, { name: "预算" }] });
    expect(retained.write(retained.snapshot)).toEqual(custom);
  } finally { await workbook.close(); }
});

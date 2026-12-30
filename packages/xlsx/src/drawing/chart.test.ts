/// <reference types="node" />

import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, test } from "vitest";
import { openXlsx } from "../package/read";

const original = Uint8Array.from(readFileSync(new URL("../../test/fixtures/native-combination-chart.xlsx", import.meta.url)));

test("interprets an independent producer's scatter series styles and numeric X/Y cache indexes", () => {
  const original = Uint8Array.from(readFileSync(new URL("../../test/fixtures/native-scatter-chart.xlsx", import.meta.url)));
  const file = openXlsx("XY producer", original);
  const [readings, control] = file.snapshot.sheets;
  expect(file.charts).toHaveLength(5);
  const styles = [["none", true], ["straight", false], ["straight", true], ["smooth", false], ["smooth", true]];
  for (const [index, chart] of file.charts.entries()) {
    const [line, markers] = styles[index]!;
    expect(chart.preview.plot).toMatchObject({
      kind: "cartesian", xAxes: [{ position: "bottom", min: -10, max: 30 }],
      yAxes: [{ position: "left", min: 0, max: 60 }],
      series: [
        { name: "Pressure", kind: "scatter", line, markers, points: [[1, 10], null, [10, 50], [26, 20]] },
        { name: "Control", kind: "scatter", line, markers, points: [[-5, 25], [12, 45], [23, 5]] }
      ]
    });
    expect(chart.sources.map(({ role, range }) => [role, range.sheetId, range.startColumn])).toEqual([
      ["x-values", readings?.id, 0], ["values", readings?.id, 1],
      ["x-values", control?.id, 0], ["values", control?.id, 1]
    ]);
  }
  expect(file.restrictions).toContain("绘图或图表");
  expect(file.write(file.snapshot)).toEqual(original);
});

/** @param name - Native part. @param edit - Change to its XML. @returns The modified regression input. */
function withPart(name: string, edit: (xml: string) => string): Uint8Array {
  const parts = unzipSync(original);
  parts[name] = strToU8(edit(strFromU8(parts[name]!)));
  return zipSync(parts);
}

test("preserves dual and shared value axes, formatted fractions, and fixed native anchors", () => {
  const file = openXlsx("收入与回款", original);
  const [dual, shared] = file.charts;
  const [data, target] = file.snapshot.sheets;
  expect(file.charts).toHaveLength(2);
  expect(dual?.anchor).toEqual({
    sheetId: data?.id, from: { row: 5, column: 1, x: 3, y: 2 }, to: { row: 5, column: 1, x: 443, y: 262 }
  });
  expect(dual?.preview.plot).toMatchObject({
    kind: "cartesian",
    xAxes: [{ categories: ["一月", "二月", "三月"] }],
    yAxes: [
      { position: "left", min: 0, max: 6000, interval: 2000, numberFormat: { decimals: 0, useGrouping: true } },
      { position: "right", min: 0, max: 0.4, interval: 0.1, gridlines: false, numberFormat: { decimals: 0, percent: true } }
    ],
    series: [
      { name: "收入", kind: "bar", xAxis: 0, yAxis: 0, values: [2000, 4000, 3000], color: "#2568AD" },
      { name: "回款比例", kind: "line", xAxis: 0, yAxis: 1, values: [0.1, 0.3, 0.2], color: "#CF4425" }
    ]
  });
  expect(dual?.sources.map(({ role, range }) => [role, range.sheetId, range.startColumn, range.startRow, range.endRow])).toEqual([
    ["categories", data?.id, 0, 1, 3], ["values", data?.id, 1, 1, 3], ["values", data?.id, 2, 1, 3]
  ]);
  expect(shared?.anchor).toEqual({
    sheetId: target?.id, from: { row: 0, column: 0, x: 8, y: 128 }, to: { row: 0, column: 0, x: 448, y: 388 }
  });
  expect(shared?.preview.plot).toMatchObject({
    yAxes: [expect.objectContaining({ max: 6000 })],
    series: [{ kind: "bar", xAxis: 0, yAxis: 0 }, { kind: "line", xAxis: 0, yAxis: 0, values: [3200, 4400, 4800] }]
  });
  expect(file.restrictions).toContain("绘图或图表");
  expect(file.snapshot.charts ?? []).toEqual([]);
  expect(file.write(file.snapshot)).toEqual(original);
  expect(file.original()).toEqual(original);
});

test("binds a separate hidden category axis using IDs even when the numeric axis nodes are reordered", () => {
  const bytes = withPart("xl/charts/chart1.xml", xml => {
    const [column, line] = xml.match(/<valAx>.*?<\/valAx>/gu)!;
    const category = xml.match(/<catAx>.*?<\/catAx>/u)![0];
    const secondary = category.replace('axId val="10"', 'axId val="20"').replace('crossAx val="100"', 'crossAx val="200"')
      .replace('<axPos', '<delete val="1"/><axPos');
    return xml.replace('<axId val="10"/><axId val="200"/>', '<axId val="20"/><axId val="200"/>')
      .replace(column! + line!, line!.replace('crossAx val="10"', 'crossAx val="20"') + column! + secondary);
  });
  const file = openXlsx("组合图", bytes);
  expect(file.charts[0]?.preview.plot).toMatchObject({
    xAxes: [{ visible: true }, { visible: false, categories: ["一月", "二月", "三月"] }],
    yAxes: [{ position: "left", max: 6000 }, { position: "right", max: 0.4 }],
    series: [{ xAxis: 0, yAxis: 0 }, { xAxis: 1, yAxis: 1 }]
  });
});

test("keeps charts with unresolved value axes in the original and continues with other valid charts", () => {
  const bytes = withPart("xl/charts/chart1.xml", xml => xml.replace('<axId val="200"/>', '<axId val="999"/>'));
  const file = openXlsx("组合图", bytes);
  expect(file.charts.map(chart => chart.preview.presentation.title)).toEqual(["本期与目标"]);
  expect(file.original()).toEqual(bytes);
});

test("uses native cell markers for a fixed chart frame with a zero-size transform", () => {
  const bytes = withPart("xl/drawings/drawing1.xml", xml => xml
    .replace("<oneCellAnchor>", '<twoCellAnchor editAs="absolute">')
    .replace("</oneCellAnchor>", "</twoCellAnchor>")
    .replace('<ext cx="4191000" cy="2476500"/>', "<to><col>6</col><colOff>28575</colOff><row>18</row><rowOff>19050</rowOff></to>")
    .replace("<xfrm/>", '<xfrm xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xfrm>'));
  expect(openXlsx("固定图框", bytes).charts[0]?.anchor).toMatchObject({
    from: { row: 5, column: 1, x: 3, y: 2 }, to: { row: 18, column: 6, x: 3, y: 2 }
  });
});

test("preserves an empty cached series using the category labels of its shared axis", () => {
  const bytes = withPart("xl/charts/chart1.xml", xml => xml.replace(/<lineChart>.*?<\/lineChart>/u, plot => plot
    .replace(/<cat>.*?<\/cat>/u, "")
    .replace(/(<numCache><formatCode>0%<\/formatCode><ptCount val="3"\/>).*?<\/numCache>/u, "$1</numCache>")));
  expect(openXlsx("空缓存点", bytes).charts[0]?.preview.plot).toMatchObject({
    xAxes: [{ categories: ["一月", "二月", "三月"] }],
    series: [{ name: "收入", xAxis: 0 }, { name: "回款比例", xAxis: 0, values: [null, null, null] }]
  });
});

test("keeps price gaps and surface row positions in a workbook with other charts", () => {
  const series = [[12, 13, 11], [15, null, 14], [8, 9, 10], [11, 10, 13]].map((values, order) =>
    `<ser><idx val="${order}"/><order val="${order}"/><tx><v>R${order}</v></tx><val><numLit><ptCount val="3"/>` +
    values.map((v, i) => v === null ? "" : `<pt idx="${i}"><v>${v}</v></pt>`).join("") + "</numLit></val></ser>").reverse().join("");
  for (const kind of ["stockChart", "surfaceChart", "surface3DChart"]) {
    const bytes = withPart("xl/charts/chart1.xml", xml => xml.replace(/<barChart>.*?<\/lineChart>/u, `<${kind}>${series}</${kind}>`));
    const file = openXlsx(kind, bytes);
    expect(file.charts[1]?.preview.plot.kind).toBe("cartesian");
    const plot = file.charts[0]?.preview.plot;
    if (kind === "stockChart") {
      expect(plot).toEqual({ kind: "stock", prices: [[12, 11, 8, 15], null, [11, 13, 10, 14]], categories: ["1", "2", "3"] });
    } else {
      expect(plot?.kind).toBe("heatmap");
      if (plot?.kind === "heatmap") expect(plot.series[1]).toEqual({ name: "R1", values: [15, null, 14] });
    }
  }
});

import { expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import {
  addBlankSlide, addSlideChart, createPresentation, getSlideCharts, getSlides, inches,
  loadPresentation, readPackagePart, savePresentation, setChartData,
  type ChartSpec, type PresentationData,
} from '../src/api/index.ts';

/** @param spec - Native plot, with an actual embedded workbook. @returns A fresh file handle. */
async function sample(spec: ChartSpec) {
  const deck = createPresentation();
  addSlideChart(addBlankSlide(deck), { x: inches(1), y: inches(1), w: inches(6), h: inches(4), spec });
  return loadPresentation(await savePresentation(deck));
}

/** @param deck - Saved presentation. @returns Chart and both independent representations of its data. */
function read(deck: PresentationData) {
  const chart = getSlideCharts(getSlides(deck)[0]!)[0]!;
  const xml = strFromU8(readPackagePart(deck, '/ppt/charts/chart1.xml')!);
  const book = unzipSync(readPackagePart(deck, '/ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx')!);
  return { chart, xml, sheet: strFromU8(book['xl/worksheets/sheet1.xml']!) };
}

it('keeps the original trendline and secondary line when renaming and adding a column', async () => {
  const deck = await sample({
    kind: 'column', categories: ['A', 'B'],
    series: [
      { name: 'West', values: [1, 2], trendline: { type: 'linear' } },
      { name: 'Margin', values: [3, 4], chartKind: 'line', secondaryAxis: true },
    ],
  });
  setChartData(read(deck).chart, { series: [
    { name: 'East', values: [7, 6], sourceIndex: 0 },
    { name: 'New', values: [5, 4], sourceIndex: null },
    { name: 'Margin', values: [3, 2], sourceIndex: 1 },
  ] });
  const { chart, xml, sheet } = read(await loadPresentation(await savePresentation(deck)));
  expect(chart.spec!.series).toMatchObject([
    { name: 'East', values: [7, 6], trendline: { type: 'linear' } },
    { name: 'New', values: [5, 4] },
    { name: 'Margin', values: [3, 2], chartKind: 'line', secondaryAxis: true },
  ]);
  expect(chart.spec!.series[1]!.trendline).toBeUndefined();
  expect(xml).toContain('Sheet1!$D$2:$D$3');
  expect(sheet).toContain('<c r="D3"><v>2</v></c>');
  expect(sheet).toContain('<t>East</t>');
  expect(sheet).not.toContain('West');
});

it('requires an explicit source when matching a displaced series would discard formatting', async () => {
  const deck = await sample({
    kind: 'column', categories: ['A'],
    series: [{name: 'Units', values: [1]}, {name: 'Rate', values: [2], chartKind: 'line', secondaryAxis: true}],
  });
  const before = read(deck);
  const series = [{name: 'New', values: [3]}, {name: 'Units', values: [4]}, {name: 'Renamed', values: [5]}];
  expect(() => setChartData(before.chart, {series})).toThrow(/sourceIndex/);
  expect(() => setChartData(before.chart, {series: series.map(item => ({...item,sourceIndex: 0}))})).toThrow(/repeated/);
  expect(read(deck).xml).toBe(before.xml);
  expect(read(deck).sheet).toBe(before.sheet);
  setChartData(before.chart, {series: series.map((item,i) => ({...item,sourceIndex: i ? i - 1 : null}))});
  expect(read(deck).chart.spec!.series[2]).toMatchObject({name: 'Renamed', chartKind: 'line', secondaryAxis: true});
});

it('edits radar values and retains the plot style', async () => {
  const deck = await sample({kind: 'radar', radarStyle: 'filled', categories: ['A', 'B'], series: [{ name: 'R', values: [2, 3] }]});
  setChartData(read(deck).chart, { series: [{ name: 'Score', values: [7, 9] }] });
  const after = read(await loadPresentation(await savePresentation(deck)));
  expect(after.chart.spec).toMatchObject({ kind: 'radar', radarStyle: 'filled', series: [{name: 'Score', values: [7, 9]}] });
  expect(after.sheet).toContain('<c r="B3"><v>9</v></c>');
});

it.each(['scatter', 'bubble'] as const)('writes independent %s channels and rejects an incomplete series atomically', async kind => {
  const series = [{name:'A', values:[1, 2], xValues:[2, 7], bubbleSizes:[3, 8]}];
  const deck = await sample(kind === 'bubble' ? {kind, categories: [], series} :
    {kind, categories: [], series: [{name:'A', values:[1, 2], xValues:[2, 7]}]});
  const before = read(deck);
  expect(() => setChartData(before.chart, {series:[{name:'A', values:[1], xValues:[]}]})).toThrow();
  expect(read(deck).xml).toBe(before.xml);
  expect(read(deck).sheet).toBe(before.sheet);
  setChartData(before.chart, {categories:[], series:[
    {name:'X1', values:[4, null], xValues:[7, 10], ...(kind === 'bubble' && {bubbleSizes:[9, 12]})},
    {name:'X2', values:[42], xValues:[23], ...(kind === 'bubble' && {bubbleSizes:[13]})},
  ]});
  const { chart, sheet, xml } = read(await loadPresentation(await savePresentation(deck)));
  expect(chart.spec!.series).toMatchObject([{name:'X1', values:[4, null], xValues:[7, 10]}, {name:'X2', values:[42], xValues:[23]}]);
  expect(sheet).toContain('<c r="A3"><v>10</v></c>');
  expect(sheet).toContain('<t>X2</t>');
  if (kind === 'bubble') {
    expect(chart.spec!.series[0]!.bubbleSizes).toEqual([9, 12]);
    expect(sheet).toContain('<c r="F2"><v>13</v></c>');
    expect(xml).toContain('Sheet1!$F$2');
  } else expect(sheet).toContain('<c r="D2"><v>42</v></c>');
});

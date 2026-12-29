// setChartData — replace a chart's values, keeping its formatting when the
// series stay the same.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  type ChartSpec,
  type PresentationData,
  addSlideChart,
  getSlideCharts,
  getSlides,
  inches,
  loadPresentation,
  readPackagePart,
  savePresentation,
  setChartData,
} from '../src/api/index.ts';
import { INTERNAL_PACKAGE } from '../src/api/_internal-symbols.ts';
import { partName } from '../src/internal/opc/index.ts';

const fixture = (name: string): string =>
  fileURLToPath(new URL(`./fixtures/minimal/${name}`, import.meta.url));
const pptxgenjsFixture = (name: string): string =>
  fileURLToPath(new URL(`./fixtures/pptxgenjs/${name}`, import.meta.url));

const CHART_PART = '/ppt/charts/chart1.xml';
const WORKBOOK_PART = '/ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx';

const COLUMN: ChartSpec = {
  kind: 'column',
  title: 'Sales',
  valueAxisTitle: 'Units',
  categories: ['Q1', 'Q2'],
  series: [
    { name: 'East', values: [1, 2], color: '#C00000' },
    { name: 'West', values: [3, 4] },
  ],
};

async function deckWith(spec: ChartSpec): Promise<PresentationData> {
  const pres = await loadPresentation(await readFile(fixture('two-slides.pptx')));
  addSlideChart(getSlides(pres)[0]!, {
    x: inches(0.5),
    y: inches(0.5),
    w: inches(6),
    h: inches(4),
    spec,
  });
  return loadPresentation(await savePresentation(pres));
}

const chartOf = (pres: PresentationData) => getSlideCharts(getSlides(pres)[0]!)[0]!;
const chartXml = (pres: PresentationData) =>
  new TextDecoder().decode(readPackagePart(pres, CHART_PART)!);

// Stands in for formatting another app wrote, which ChartSpec cannot carry.
function editChartXml(pres: PresentationData, edit: (xml: string) => string): void {
  const part = pres[INTERNAL_PACKAGE].getPart(partName(CHART_PART))!;
  part.data = new TextEncoder().encode(edit(new TextDecoder().decode(part.data)));
}

const MARKER = '<c:dPt><c:idx val="0"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/></c:dPt>';

function withForeignFormatting(pres: PresentationData): void {
  editChartXml(pres, (xml) =>
    xml
      .replace(/(<c:ser>(?:(?!<\/c:ser>)[\s\S])*?<\/c:tx>)/, `$1${MARKER}`)
      .replaceAll(
        /<c:numCache><c:formatCode>General<\/c:formatCode>/g,
        '<c:numCache><c:formatCode>#,##0"件"</c:formatCode>',
      ),
  );
}

function sheetXml(pres: PresentationData): string {
  const files = unzipSync(readPackagePart(pres, WORKBOOK_PART)!);
  return strFromU8(files['xl/worksheets/sheet1.xml']!);
}

describe('setChartData', () => {
  it('replaces values in place, keeping everything else in the chart', async () => {
    const pres = await deckWith(COLUMN);
    withForeignFormatting(pres);
    const before = chartXml(pres);

    setChartData(chartOf(pres), {
      categories: ['Q1', 'Q2', 'Q3'],
      series: [
        { name: 'West', values: [30, 40, null] },
        { name: 'East', values: [10, 20, 25] },
      ],
    });

    const reread = await loadPresentation(await savePresentation(pres));
    const spec = chartOf(reread).spec!;
    expect(spec.categories).toEqual(['Q1', 'Q2', 'Q3']);
    expect(spec.series.map((s) => [s.name, s.values])).toEqual([
      ['East', [10, 20, 25]],
      ['West', [30, 40, null]],
    ]);
    const after = chartXml(reread);
    expect(after).toContain(MARKER);
    expect(after.match(/#,##0"件"/g)).toHaveLength(2);
    // Only the caches and their ranges differ.
    const strip = (xml: string) =>
      xml.replace(/<c:(str|num)Cache>[\s\S]*?<\/c:\1Cache>/g, '').replace(/<c:f>[^<]*<\/c:f>/g, '');
    expect(strip(after)).toBe(strip(before));
    expect(after).toContain('<c:f>Sheet1!$A$2:$A$4</c:f>');
    expect(after).toContain('<c:f>Sheet1!$C$2:$C$4</c:f>');

    // The workbook "Edit data" opens holds the new values.
    const sheet = sheetXml(reread);
    expect(sheet).toContain('Q3');
    expect(sheet).toContain('<v>25</v>');
  });

  it('changes only values when categories and series are left out', async () => {
    const pres = await deckWith(COLUMN);
    setChartData(chartOf(pres), {
      series: [
        { name: 'East', values: [5, 6] },
        { name: 'West', values: [7, 8] },
      ],
    });
    const spec = chartOf(pres).spec!;
    expect(spec.categories).toEqual(['Q1', 'Q2']);
    expect(spec.series.map((s) => s.values)).toEqual([
      [5, 6],
      [7, 8],
    ]);
  });

  it('rebuilds on a change of kind and then accepts a series rename', async () => {
    const pres = await deckWith(COLUMN);
    withForeignFormatting(pres);
    setChartData(chartOf(pres), {
      kind: 'line',
      series: [
        { name: 'East', values: [1, 1] },
        { name: 'North', values: [2, 2] },
      ],
    });
    const spec = chartOf(pres).spec!;
    expect(spec.kind).toBe('line');
    expect(spec.title).toBe('Sales');
    expect(spec.valueAxisTitle).toBe('Units');
    expect(spec.series.map((s) => s.name)).toEqual(['East', 'North']);
    expect(spec.series[0]!.color).toBe('#C00000');
    expect(chartXml(pres)).not.toContain('件');

    setChartData(chartOf(pres), {
      series: [
        { name: 'East', values: [1, 1] },
        { name: 'South', values: [2, 2] },
      ],
    });
    expect(chartOf(pres).spec!.series.map((s) => s.name)).toEqual(['East', 'South']);

    setChartData(chartOf(pres), { kind: 'pie', series: [{ name: 'Share', values: [3, 7] }] });
    expect(chartOf(pres).spec!.kind).toBe('pie');
    expect(() =>
      setChartData(chartOf(pres), {
        kind: 'doughnut',
        series: [
          { name: 'A', values: [1, 2] },
          { name: 'B', values: [1, 2] },
        ],
      }),
    ).toThrow(/a doughnut chart takes exactly one series/);
  });

  it('throws when a series does not have one value per category, changing nothing', async () => {
    const pres = await deckWith(COLUMN);
    const before = chartXml(pres);
    expect(() => setChartData(chartOf(pres), { categories: ['Q1', 'Q2', 'Q3'] })).toThrow(
      /series "East" has 2 values for 3 categories/,
    );
    expect(() =>
      setChartData(chartOf(pres), {
        series: [
          { name: 'East', values: [1] },
          { name: 'West', values: [1, 2] },
        ],
      }),
    ).toThrow(/series "East" has 1 values for 2 categories/);
    expect(() =>
      setChartData(chartOf(pres), {
        series: [
          { name: 'East', values: [1, 2] },
          { name: 'East', values: [1, 2] },
        ],
      }),
    ).toThrow(/distinct/);
    expect(chartXml(pres)).toBe(before);
  });

  it('retains a text X channel and writes labels as text cells even when they look numeric', async () => {
    const pres = await deckWith({
      kind: 'scatter', categories: [],
      series: [{name: 'Observations', xValues: [1, 2], values: [7, 9]}],
    });
    editChartXml(pres, xml => xml.replace(/<c:xVal>[\s\S]*?<\/c:xVal>/, channel =>
      channel.replaceAll('numRef', 'strRef').replaceAll('numCache', 'strCache')
        .replace(/<c:formatCode>.*?<\/c:formatCode>/, '')
        .replace('<c:v>1</c:v>', '<c:v>001</c:v>').replace('<c:v>2</c:v>', '<c:v>May</c:v>')));
    const chart = chartOf(pres);
    expect(chart.spec!.series[0]!.xLabels).toEqual(['001', 'May']);
    expect(() => setChartData(chart, {series:[{name:'Revised', xValues:[1, 2], values:[3, 4]}]})).toThrow(/X channel/);
    setChartData(chart, {series:[{name:'Revised', xLabels:['001', 'June'], values:[3, 4]}]});
    const after = await loadPresentation(await savePresentation(pres));
    expect(chartOf(after).spec!.series[0]).toMatchObject({name:'Revised',xLabels:['001', 'June'],values:[3,4]});
    const sheet = strFromU8(unzipSync(readPackagePart(after, WORKBOOK_PART)!)['xl/worksheets/sheet1.xml']!);
    expect(sheet).toContain('<t>001</t>');
    expect(sheet).toContain('<t>June</t>');
  });

  it('throws on a chart whose values it cannot replace', async () => {
    const pres = await deckWith({
      kind: 'scatter',
      categories: [],
      series: [{ name: 'S', values: [1, 2], xValues: [3, 4] }],
    });
    expect(() => setChartData(chartOf(pres), { series: [] })).toThrow(
      /the data of a scatter chart cannot be replaced/,
    );
    editChartXml(pres, (xml) => xml.replace(/<c:scatterChart>[\s\S]*<\/c:scatterChart>/, ''));
    expect(() => setChartData(chartOf(pres), {})).toThrow(
      /the data of this chart cannot be replaced/,
    );
  });

  it('keeps a multi-level category axis but refuses to replace its categories', async () => {
    const pres = await deckWith({
      kind: 'column',
      categories: ['Q1', 'Q2'],
      categoryGroupLevels: [['2026', '']],
      series: [{ name: 'S', values: [1, 2] }],
    });
    setChartData(chartOf(pres), { series: [{ name: 'S', values: [3, 4] }] });
    const spec = chartOf(pres).spec!;
    expect(spec.series[0]!.values).toEqual([3, 4]);
    expect(spec.categoryGroupLevels).toEqual([['2026', '']]);
    expect(() => setChartData(chartOf(pres), { categories: ['A', 'B'] })).toThrow(
      /several category levels/,
    );
  });

  it('replaces the one-level multiLvlStrRef categories pptxgenjs writes', async () => {
    const pres = await loadPresentation(await readFile(pptxgenjsFixture('combo.pptx')));
    const chart = chartOf(pres);
    const names = chart.spec!.series.map((s) => s.name);
    setChartData(chart, {
      categories: ['A', 'B', 'C', 'NEW'],
      series: names.map((name, i) => ({ name, values: [1, 2, 3, i] })),
    });
    const reread = await loadPresentation(await savePresentation(pres));
    const spec = chartOf(reread).spec!;
    expect(spec.categories).toEqual(['A', 'B', 'C', 'NEW']);
    expect(spec.series.map((s) => s.values)).toEqual(names.map((_, i) => [1, 2, 3, i]));
    const xml = new TextDecoder().decode(readPackagePart(reread, '/ppt/charts/chart2.xml')!);
    expect(xml).toContain('<c:f>Sheet1!$A$2:$A$5</c:f>');
    expect(xml).not.toMatch(/<c:multiLvlStrCache>\s*<c:ptCount val="3"\/>/);

    // Renaming labels at the same length changes them too.
    setChartData(chartOf(reread), { categories: ['x', 'y', 'z', 'w'] });
    expect(chartOf(reread).spec!.categories).toEqual(['x', 'y', 'z', 'w']);
  });

  it('throws on empty categories or series', async () => {
    const pres = await deckWith(COLUMN);
    expect(() =>
      setChartData(chartOf(pres), { categories: [], series: [{ name: 'East', values: [] }] }),
    ).toThrow(/must not be empty/);
    expect(() => setChartData(chartOf(pres), { series: [] })).toThrow(/must not be empty/);
  });

  it('takes date serial numbers on a date category axis', async () => {
    const pres = await deckWith(COLUMN);
    editChartXml(pres, (xml) =>
      xml.replaceAll(
        /<c:cat>[\s\S]*?<\/c:cat>/g,
        '<c:cat><c:numRef><c:f>Sheet1!$A$2:$A$3</c:f><c:numCache><c:formatCode>m/d</c:formatCode>' +
          '<c:ptCount val="2"/><c:pt idx="0"><c:v>45292</c:v></c:pt><c:pt idx="1"><c:v>45299</c:v></c:pt>' +
          '</c:numCache></c:numRef></c:cat>',
      ),
    );
    expect(chartOf(pres).spec!.categories).toEqual(['45292', '45299']);
    expect(() =>
      setChartData(chartOf(pres), {
        categories: ['8/4', '8/11'],
        series: [
          { name: 'East', values: [1, 2] },
          { name: 'West', values: [3, 4] },
        ],
      }),
    ).toThrow(/numeric \(date\) categories; pass numbers/);
    setChartData(chartOf(pres), {
      categories: ['45306', '45313', '45320'],
      series: [
        { name: 'East', values: [1, 2, 3] },
        { name: 'West', values: [4, 5, 6] },
      ],
    });
    expect(chartOf(pres).spec!.categories).toEqual(['45306', '45313', '45320']);
    expect(chartXml(pres).match(/<c:formatCode>m\/d<\/c:formatCode>/g)).toHaveLength(2);
  });

  it('leaves the formulas alone on a chart without an embedded workbook', async () => {
    const pres = await deckWith(COLUMN);
    pres[INTERNAL_PACKAGE].setRels(partName(CHART_PART), { items: [] });
    const formulas = (xml: string) => xml.match(/<c:f>[^<]*<\/c:f>/g);
    const before = formulas(chartXml(pres));
    setChartData(chartOf(pres), {
      categories: ['Q1', 'Q2', 'Q3'],
      series: [
        { name: 'East', values: [1, 2, 3] },
        { name: 'West', values: [4, 5, 6] },
      ],
    });
    expect(formulas(chartXml(pres))).toEqual(before);
    expect(chartOf(pres).spec!.categories).toEqual(['Q1', 'Q2', 'Q3']);
  });
});

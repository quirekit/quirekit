import { describe, expect, it } from 'vitest';
import {
  _internalPackageOf, addBlankSlide, addSlideChart, createPresentation, getSlideCharts,
  getSlideShapes, inches, loadPresentation, savePresentation, setChartSpec, validatePresentation,
} from '../src/api/index.ts';

const bounds = { x: inches(0), y: inches(0), w: inches(5), h: inches(3) };
const row = { name: 'Visits', values: [13, 21] };
const labels = { showValue: true, showCategory: false, showSeriesName: false, showPercent: false, position: 'outEnd' } as const;
const spec = { kind: 'bar', categories: ['A', 'B'], series: [row], grouping: 'stacked' } as const;

describe('positions on stacked bars and columns', () => {
  it('checks chart, series and point labels before touching either part', () => {
    const deck = createPresentation(), slide = addBlankSlide(deck);
    expect(() => addSlideChart(slide, { ...bounds, spec: { ...spec, dataLabels: labels } })).toThrow(/stacked/i);
    expect(getSlideShapes(slide)).toHaveLength(0);
    addSlideChart(slide, { ...bounds, spec: { ...spec, grouping: 'clustered', dataLabels: labels } });
    const chart = getSlideCharts(slide)[0]!;
    const parts = _internalPackageOf(deck).parts.map(part => part.data);
    for (const override of [{ dataLabels: labels }, { pointDataLabels: [null, labels] }]) {
      expect(() => setChartSpec(chart, {
        ...spec, kind: 'column', grouping: 'percentStacked', series: [{ ...row, ...override }],
      })).toThrow(/stacked/i);
    }
    expect(_internalPackageOf(deck).parts.map(part => part.data)).toEqual(parts);
    expect(validatePresentation(deck)).toEqual([]);
  });

  it('finds imported violations inside the relevant plot group without rewriting them', async () => {
    const deck = createPresentation(), slide = addBlankSlide(deck);
    addSlideChart(slide, { ...bounds, spec: {
      ...spec, kind: 'column', series: [{ ...row, pointDataLabels: [{ ...labels, position: 'inEnd' }] },
        { ...row, name: 'Trend', chartKind: 'line', dataLabels: { ...labels, position: 't' } }],
    } });
    expect(validatePresentation(deck)).toEqual([]);
    const part = _internalPackageOf(deck).parts.find(item => item.name.endsWith('/chart1.xml'))!;
    part.data = new TextEncoder().encode(new TextDecoder().decode(part.data).replace('val="inEnd"', 'val="outEnd"'));
    const reopened = await loadPresentation(await savePresentation(deck));
    expect(validatePresentation(reopened, new Set())).toEqual([]);
    expect(validatePresentation(reopened, new Set(['/ppt/slides/slide1.xml']))).toHaveLength(1);
    expect(validatePresentation(reopened)).toContainEqual(expect.objectContaining({
      partName: part.name, severity: 'error', message: expect.stringMatching(/outEnd/),
    }));
  });
});

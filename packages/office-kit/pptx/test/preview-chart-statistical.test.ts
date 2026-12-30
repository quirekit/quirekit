import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import {
  addSlide,
  addSlideChart,
  findSlideLayout,
  inches,
  loadPresentation,
  type ChartSpec,
} from '../src/api/index.ts';
import { renderSlideToSvg } from '../../preview/src/index.ts';
const fixturePath = fileURLToPath(new URL('./fixtures/minimal/blank.pptx', import.meta.url));

/** @param spec - Authored chart. @returns The complete slide in local SVG coordinates. */
async function renderChart(spec: ChartSpec): Promise<string> {
  const pres = await loadPresentation(await readFile(fixturePath));
  const layout = findSlideLayout(pres, 'Blank');
  if (!layout) throw new Error('Blank layout not found');
  const slide = addSlide(pres, { layout });
  addSlideChart(slide, { x: inches(1), y: inches(1), w: inches(8), h: inches(5), spec });
  return renderSlideToSvg(pres, slide);
}

it('draws stock ranges with missing prices and authored rise/fall colors', async () => {
  const svg = await renderChart({
    kind: 'stock', categories: ['Mon', 'Tue', 'Wed'],
    series: [
      { name: 'Open', values: [12, 13, 11] }, { name: 'High', values: [15, null, 14] },
      { name: 'Low', values: [8, 9, 10] }, { name: 'Close', values: [11, 10, 13] },
    ],
    upDownBars: { upColor: '#123456', downColor: '#654321' },
  });
  expect(svg).toContain('data-pptx-chart-point="3/0"');
  expect(svg).not.toContain('data-pptx-chart-point="3/1"');
  expect(svg).toContain('fill="#654321"');
  expect(svg).toContain('fill="#123456"');
  expect(svg).toContain('Wed');
});

it('maps sparse surface caches into cells with source coordinates and escaped labels', async () => {
  const svg = await renderChart({
    kind: 'surface', categories: ['Mon', 'Tue'],
    series: [{ name: 'A & B', values: [-3, null] }, { name: 'C', values: [0, 4] }],
  });
  expect(svg).toContain('A &amp; B');
  expect(svg).toContain('fill="#eef5ff"');
  expect(svg).toContain('fill="#18427b"');
  expect(svg).not.toContain('data-pptx-chart-point="0/1"');
  expect(svg).toContain('data-pptx-chart-point="1/1"');
  expect(svg).not.toMatch(/NaN|Infinity/);
});

it.each(['bar', 'column', 'line', 'area'] as const)('retains negative percentages in %s', async kind => {
  const svg = await renderChart({
    kind, grouping: 'percentStacked', categories: ['Mon', 'Tue'],
    series: [{ name: 'A', values: [-3, 1] }, { name: 'B', values: [4, 2] }],
  });
  expect(svg).toContain('-100%');
  expect(svg).not.toMatch(/NaN|Infinity/);
});

it('keeps a single surface category centered and limits the length of row labels', async () => {
  const svg = await renderChart({
    kind: 'surface', categories: ['Only'],
    series: [{ name: '非常长的门店名称'.repeat(20), values: [5] }, { name: '短', values: [5] }],
  });
  expect(svg).toContain('…');
  expect(svg).toContain('fill="#6f9bd5"');
  const cell = svg.match(/data-pptx-chart-point="0\/0"><rect x="([\d.]+)" y="[^"]+" width="([\d.]+)"/u);
  const label = svg.match(/<text x="([\d.]+)"[^>]*>Only<\/text>/u);
  expect(Number(label?.[1])).toBeCloseTo(Number(cell?.[1]) + Number(cell?.[2]) / 2, 1);
});

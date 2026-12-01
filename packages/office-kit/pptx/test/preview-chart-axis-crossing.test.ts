// Bars grow from where the category axis crosses the value axis. When the
// auto range leaves zero out (values near 300 give an axis from 295), they
// grow from the axis end instead of a zero below the plot.

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  addSlide,
  addSlideChart,
  findSlideLayout,
  inches,
  loadPresentation,
  type ChartSpec,
} from '../src/api/index.ts';
import { renderSlideToSvg } from '../../preview/src/index.ts';
import { attrsOf } from './lib/svg-query.ts';

const frame = { x: inches(1), y: inches(1), w: inches(8), h: inches(5) };

async function render(spec: ChartSpec) {
  const pres = await loadPresentation(
    await readFile(new URL('./fixtures/minimal/blank.pptx', import.meta.url)),
  );
  const slide = addSlide(pres, { layout: findSlideLayout(pres, 'Blank')! });
  addSlideChart(slide, { ...frame, spec });
  return renderSlideToSvg(pres, slide);
}

const values = [300.4, 305.2, 313.6, 328.6];

describe('bars on a value axis that leaves zero out', () => {
  it('keeps columns inside the chart frame', async () => {
    const svg = await render({
      kind: 'column',
      categories: ['Q4', 'Q1', 'Q2', 'Q3'],
      series: [{ name: 'Deposits', values, color: '#15483C' }],
    });
    const bars = attrsOf(svg, 'rect').filter((r) => r.fill === '#15483C');
    expect(bars).toHaveLength(4);
    const bottom = 6 * 96;
    for (const bar of bars) expect(Number(bar.y) + Number(bar.height)).toBeLessThanOrEqual(bottom + 0.5);
    // Growing from the axis end keeps the order of heights the values give.
    const heights = bars.map((bar) => Number(bar.height));
    expect([...heights].sort((a, b) => a - b)).toEqual(heights);
  });

  it('keeps horizontal bars inside the chart frame', async () => {
    const svg = await render({
      kind: 'bar',
      categories: ['Q4', 'Q1', 'Q2', 'Q3'],
      series: [{ name: 'Deposits', values, color: '#15483C' }],
    });
    const bars = attrsOf(svg, 'rect').filter((r) => r.fill === '#15483C');
    expect(bars).toHaveLength(4);
    for (const bar of bars) expect(Number(bar.x)).toBeGreaterThanOrEqual(96 - 0.5);
  });

  it('still grows from zero when the axis holds it', async () => {
    const svg = await render({
      kind: 'column',
      categories: ['A', 'B'],
      series: [{ name: 'S', values: [10, 20], color: '#15483C' }],
    });
    const [a, b] = attrsOf(svg, 'rect').filter((r) => r.fill === '#15483C');
    expect(Number(a!.y) + Number(a!.height)).toBeCloseTo(Number(b!.y) + Number(b!.height), 3);
    expect(Number(b!.height)).toBeCloseTo(Number(a!.height) * 2, 0);
  });
});

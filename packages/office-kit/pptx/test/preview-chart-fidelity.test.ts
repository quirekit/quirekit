// Structural regression tests for chart rendering. They assert on the emitted
// SVG so they run in CI without a presentation engine, and pin the renderer to
// the reference desktop app's behavior for:
//
//   - no invented chart-area border (the reference desktop app draws none unless authored)
//   - value + category axis spines and major tick marks are drawn
//   - bar charts order categories bottom-to-top
//   - stacked charts use the authored series color and scale the value axis
//     to the per-category stacked total
//   - area fills are opaque and draw no markers
//   - line markers follow the "Line with Markers" subtype + the reference desktop app's
//     automatic marker-symbol rotation (diamond, square, triangle, x, …)

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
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
import { attrsOf, countTags } from './lib/svg-query.ts';

const fixturePath = fileURLToPath(new URL('./fixtures/minimal/blank.pptx', import.meta.url));

const renderChart = async (spec: ChartSpec): Promise<string> => {
  const pres = await loadPresentation(await readFile(fixturePath));
  const layout = findSlideLayout(pres, 'Blank');
  if (!layout) throw new Error('Blank layout not found');
  const slide = addSlide(pres, { layout });
  addSlideChart(slide, { x: inches(1), y: inches(1), w: inches(8), h: inches(5), spec });
  return renderSlideToSvg(pres, slide);
};

// Count `<line>` elements painted in the default near-black axis color.
const blackLines = (svg: string): number => (svg.match(/<line[^>]*stroke="#000000"/g) ?? []).length;

// The y of the first `<text>` whose content is exactly `label`.
const labelY = (svg: string, label: string): number => {
  const m = svg.match(new RegExp(`<text([^>]*)>${label}</text>`));
  if (!m) throw new Error(`no <text> with content "${label}"`);
  const y = m[1]!.match(/\by="([\d.]+)"/);
  if (!y) throw new Error(`<text>${label}</text> has no y`);
  return Number(y[1]);
};

// Numeric value-axis tick labels (category labels here are letters, so the
// numeric ones are the axis ticks).
const numericLabels = (svg: string): number[] =>
  [...svg.matchAll(/<text[^>]*>(\d+)<\/text>/g)].map((m) => Number(m[1]));

describe('chart fidelity vs the reference desktop app', () => {
  it('draws no chart-area border by default', async () => {
    const svg = await renderChart({
      kind: 'column',
      categories: ['A', 'B'],
      series: [{ name: 'S', values: [1, 2] }],
    });
    // The chart-area backdrop is white-filled with no stroke.
    expect(svg).toMatch(/<rect[^>]*fill="#FFFFFF"[^>]*stroke="none"/);
  });

  it('honors an authored chart-area border', async () => {
    const svg = await renderChart({
      kind: 'column',
      categories: ['A', 'B'],
      series: [{ name: 'S', values: [1, 2] }],
      chartAreaStrokeColor: '#FF0000',
    });
    expect(svg).toContain('stroke="#FF0000"');
  });

  it('draws value + category axis spines and tick marks for a column chart', async () => {
    const svg = await renderChart({
      kind: 'column',
      categories: ['A', 'B', 'C', 'D'],
      series: [{ name: 'S', values: [1, 2, 3, 4] }],
    });
    // 2 spines + 5 category-boundary ticks + value-axis ticks → comfortably > 6.
    expect(blackLines(svg)).toBeGreaterThan(6);
  });

  it('does not draw value-axis gridlines unless authored', async () => {
    const svg = await renderChart({
      kind: 'column',
      categories: ['A', 'B'],
      series: [{ name: 'S', values: [1, 2] }],
    });
    // The old gridline color must not appear for an unauthored axis.
    expect(svg).not.toContain('stroke="#E5E7EB"');
  });

  it('orders bar-chart categories bottom-to-top', async () => {
    const svg = await renderChart({
      kind: 'bar',
      categories: ['Low', 'High'],
      series: [{ name: 'S', values: [1, 2] }],
    });
    // 'Low' (category 0) sits at the bottom → larger y than 'High'.
    expect(labelY(svg, 'Low')).toBeGreaterThan(labelY(svg, 'High'));
  });

  it('paints stacked-column segments in the authored series colors', async () => {
    const svg = await renderChart({
      kind: 'column',
      grouping: 'stacked',
      categories: ['A'],
      series: [
        { name: 'P1', values: [10], color: '#FF0000' },
        { name: 'P2', values: [20], color: '#00FF00' },
      ],
    });
    expect(svg).toContain('fill="#FF0000"');
    expect(svg).toContain('fill="#00FF00"');
  });

  it('scales a stacked value axis to the per-category total', async () => {
    const svg = await renderChart({
      kind: 'column',
      grouping: 'stacked',
      categories: ['A'],
      series: [
        { name: 'P1', values: [10] },
        { name: 'P2', values: [20] },
      ],
    });
    // Axis must reach the stacked total (30) — not the largest single value (20).
    expect(Math.max(...numericLabels(svg))).toBeGreaterThanOrEqual(30);
  });

  it('extends a stacked value axis below zero for negative segments', async () => {
    const svg = await renderChart({
      kind: 'column',
      grouping: 'stacked',
      categories: ['A'],
      series: [
        { name: 'P1', values: [-10] },
        { name: 'P2', values: [20] },
      ],
    });
    // Re-scan including the sign so negative ticks aren't read as positive.
    const labels = [...svg.matchAll(/<text[^>]*>(-?\d+)<\/text>/g)].map((m) => Number(m[1]));
    expect(Math.min(...labels)).toBeLessThanOrEqual(-10);
    expect(Math.max(...labels)).toBeGreaterThanOrEqual(20);
  });

  it('pads the automatic maximum by 1/20 of the range before rounding up', async () => {
    // 96 + (96 - 10)/20 = 100.3 is past the 100 tick, so the axis ends at 120.
    const svg = await renderChart({
      kind: 'column',
      categories: ['A', 'B'],
      series: [{ name: 'S', values: [10, 96] }],
    });
    expect(Math.max(...numericLabels(svg))).toBe(120);
  });

  it('keeps zero out of a narrow automatic range on the primary axis', async () => {
    // 90 is above 5/6 of 100, so the automatic minimum is not zero: 89.5–100.5
    // after padding, rounded out to the step of 2.
    const svg = await renderChart({
      kind: 'line',
      categories: ['A', 'B', 'C'],
      series: [{ name: 'S', values: [90, 95, 100] }],
    });
    const labels = numericLabels(svg);
    expect(Math.min(...labels)).toBe(88);
    expect(Math.max(...labels)).toBe(102);
  });

  it('labels a percentStacked value axis 0%..100% (no spreadsheet-style headroom)', async () => {
    const svg = await renderChart({
      kind: 'column',
      grouping: 'percentStacked',
      categories: ['A', 'B'],
      series: [
        { name: 'P1', values: [1, 3] },
        { name: 'P2', values: [1, 1] },
      ],
    });
    expect(svg).toContain('>100%<');
    expect(svg).toContain('>0%<');
    // No spurious 120% tick from auto-headroom, and no raw 0..1 decimals.
    expect(svg).not.toContain('>120%<');
    expect(svg).not.toMatch(/>0\.\d+</);
  });

  it('stacks each cluster bottom-up (series 0 lowest)', async () => {
    const svg = await renderChart({
      kind: 'bar',
      categories: ['A'],
      series: [
        { name: 'S0', values: [10], color: '#FF0000' },
        { name: 'S1', values: [10], color: '#00FF00' },
      ],
    });
    const rectY = (color: string): number => {
      const m = svg.match(new RegExp(`<rect[^>]*y="([\\d.]+)"[^>]*fill="${color}"`));
      if (!m) throw new Error(`no rect for ${color}`);
      return Number(m[1]);
    };
    // Series 0 (red) sits below series 1 (green) → larger y.
    expect(rectY('#FF0000')).toBeGreaterThan(rectY('#00FF00'));
  });

  it('draws value-axis gridlines when authored', async () => {
    const svg = await renderChart({
      kind: 'column',
      categories: ['A', 'B'],
      series: [{ name: 'S', values: [1, 2] }],
      valueAxisMajorGridlines: true,
      valueAxisMajorGridlineColor: '#ABCDEF',
    });
    expect(svg).toContain('stroke="#ABCDEF"');
  });

  it('paints each area with its own stroke and retained fill opacity', async () => {
    const svg = await renderChart({
      kind: 'area',
      categories: ['A', 'B'],
      series: [
        { name: 'Front', values: [8, 6], color: '#135793', fillOpacity: 0.4 },
        { name: 'Back', values: [2, 4], color: '#a31529' },
      ],
    });
    const paths = (svg.toLowerCase().match(/<path [^>]+>/gu) ?? []).filter(line => /#135793|#a31529/u.test(line));
    expect(paths[0]).toContain('fill="#a31529"');
    expect(paths[1]).toContain('stroke="#a31529"');
    expect(paths[2]).toContain('fill="#135793"');
    expect(paths[2]).toContain('fill-opacity="0.4');
    expect(paths[3]).toContain('stroke="#135793"');
  });

  it('fills area charts opaquely and draws no markers', async () => {
    const svg = await renderChart({
      kind: 'area',
      categories: ['A', 'B', 'C'],
      series: [{ name: 'S', values: [1, 2, 3] }],
    });
    expect(svg).not.toContain('fill-opacity');
    // Area charts plot the fill + line as <path>; no marker glyphs.
    expect(countTags(svg, 'polygon')).toBe(0);
    expect(countTags(svg, 'circle')).toBe(0);
  });

  it('draws diamond markers for a default ("with markers") line chart', async () => {
    const svg = await renderChart({
      kind: 'line',
      categories: ['A', 'B', 'C'],
      series: [{ name: 'S', values: [1, 2, 3] }],
    });
    // Series 0's automatic marker is a diamond → one <polygon> per point.
    expect(countTags(svg, 'polygon')).toBeGreaterThanOrEqual(3);
    expect(countTags(svg, 'circle')).toBe(0);
  });

  it('draws no markers for the plain "Line" subtype (lineMarkers: false)', async () => {
    const svg = await renderChart({
      kind: 'line',
      categories: ['A', 'B', 'C'],
      series: [{ name: 'S', values: [1, 2, 3] }],
      lineMarkers: false,
    });
    expect(countTags(svg, 'polygon')).toBe(0);
    expect(countTags(svg, 'circle')).toBe(0);
    // The connecting line is still drawn.
    expect(countTags(svg, 'path')).toBeGreaterThanOrEqual(1);
  });

  it('paints markers in markerColor / markerLineColor instead of the series color', async () => {
    const svg = await renderChart({
      kind: 'line',
      categories: ['A', 'B'],
      series: [
        {
          name: 'S',
          values: [1, 2],
          color: '#112233',
          markerSymbol: 'circle',
          markerColor: '#AABBCC',
          markerLineColor: '#DD0000',
        },
      ],
      legend: { position: 'r' },
    });
    // Two data points + the legend swatch.
    const markers = svg.match(/<circle[^>]*fill="#AABBCC" stroke="#DD0000"[^>]*\/>/g) ?? [];
    expect(markers).toHaveLength(3);
    expect(svg).not.toMatch(/<circle[^>]*fill="#112233"/);
  });

  it('strokes the series line in lineColor and keeps plain markers unstroked', async () => {
    const svg = await renderChart({
      kind: 'line',
      categories: ['A', 'B'],
      series: [
        {
          name: 'S',
          values: [1, 2],
          color: '#112233',
          lineColor: '#00AA00',
          markerSymbol: 'circle',
        },
      ],
    });
    expect(svg).toMatch(/<path[^>]*fill="none" stroke="#00AA00"/);
    expect(svg).not.toMatch(/<path[^>]*fill="none" stroke="#112233"/);
    // No authored marker colors: the marker takes the series color, no outline.
    expect(svg).toMatch(/<circle[^>]*fill="#112233"\/>/);
  });

  it('uses the automatic marker rotation across series (not all circles)', async () => {
    const svg = await renderChart({
      kind: 'line',
      categories: ['A', 'B'],
      series: [
        { name: '1', values: [1, 2] },
        { name: '2', values: [2, 1] },
        { name: '3', values: [1, 3] },
        { name: '4', values: [3, 1] },
      ],
    });
    // diamond (series 0) + triangle (series 2) → polygons; square (series 1)
    // → rects; none render as circles.
    expect(countTags(svg, 'circle')).toBe(0);
    expect(countTags(svg, 'polygon')).toBeGreaterThanOrEqual(4);
  });

  // `pointColors` writes a `<c:dPt>` per point, which the reference desktop app paints over
  // the series fill on any chart kind: the "one bar in colour, the rest in
  // grey" exhibit depends on it.
  it.each(['column', 'bar'] as const)(
    'paints per-point colors on a clustered %s chart',
    async (kind) => {
      const svg = await renderChart({
        kind,
        categories: ['A', 'B', 'C'],
        series: [
          { name: 'S', values: [3, 2, 1], color: '#111111', pointColors: ['#1E4FFF', null] },
        ],
      });
      const fills = attrsOf(svg, 'rect').map((attrs) => attrs['fill']);
      expect(fills.filter((fill) => fill === '#1E4FFF')).toHaveLength(1);
      // A null or missing entry leaves that point on the series color.
      expect(fills.filter((fill) => fill === '#111111')).toHaveLength(2);
    },
  );
});

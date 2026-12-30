import { chartHeatColor, chartHeatmap, chartStockPrices } from '@quirekit/chart';
import type { ReadChartSpec } from '@quirekit/office-kit-pptx';
import type { PlotBounds } from './types';

/**
 * @param color - Source chart color.
 * @param fallback - Theme default.
 * @returns A literal SVG paint.
 */
function paint(color: string | undefined, fallback: string): string {
  return color && /^#[a-f0-9]{6}$/i.test(color) ? color : fallback;
}

/**
 * @param frame - Local plot rectangle.
 * @param spec - Source prices and candle styles.
 * @param count - Source categories, including gaps.
 * @param range - Actual axis limits after automatic scaling.
 * @param accent - Host palette color.
 * @returns Price ranges with opening/closing ticks or authored candle bodies.
 */
export function renderStock(frame: PlotBounds, spec: ReadChartSpec, count: number,
  range: { min: number; max: number }, accent?: string): string {
  const prices = chartStockPrices(spec.series.map(series => series.values));
  if (!prices || !count || range.max <= range.min) return '';
  const slot = frame.plotW / count;
  const gap = Math.max(0, Math.min(500, spec.upDownBars?.gapWidthPct ?? 150));
  const half = Math.min(12, slot / (2 + gap / 50));
  // A series color belongs to its data, not to the shared high/low stroke.
  const ink = paint(accent, '#356BBC');
  /** @param value - Source price. @returns Vertical position clipped to the authored axis. */
  const y = (value: number) => frame.plotY + frame.plotH *
    (1 - (Math.min(range.max, Math.max(range.min, value)) - range.min) / (range.max - range.min));
  const out: string[] = [];
  prices.slice(0, count).forEach((price, column) => {
    if (!price) return;
    const [open, close, low, high] = price;
    if (low > range.max || high < range.min) return;
    const x = frame.plotX + (column + 0.5) * slot;
    const last = spec.series.length - 1;
    out.push(`<g data-pptx-chart-point="${last}/${column}" stroke="${ink}" stroke-width="1.25">`);
    out.push(`<path d="M${x} ${y(high)}V${y(low)}" fill="none"/>`);
    if (open !== null && spec.upDownBars && open !== close) {
      const fill = close > open ? paint(spec.upDownBars.upColor, '#ffffff') : paint(spec.upDownBars.downColor, ink);
      out.push(`<rect x="${x-half}" y="${y(Math.max(open,close))}" width="${2*half}" height="${Math.abs(y(close)-y(open))}" fill="${fill}"/>`);
    } else {
      if (open !== null) out.push(`<path d="M${x-half} ${y(open)}H${x}"/>`);
      out.push(`<path d="M${x} ${y(close)}h${half}"/>`);
    }
    out.push('</g>');
  });
  return out.join('');
}

/**
 * @param frame - Local plot rectangle.
 * @param spec - Series in depth order, with source gaps.
 * @param count - Category count.
 * @param label - Host label painter, responsible for escaping and reflection.
 * @returns A top-down color map with the first data row at the bottom.
 */
export function renderSurface(frame: PlotBounds, spec: ReadChartSpec, count: number,
  label: (x: number, y: number, text: string) => string): string {
  if (!count || !spec.series.length || frame.plotH <= 0 || frame.plotW <= 0) return '';
  const { data, min, max } = chartHeatmap(spec.series.map(series => series.values));
  const w = frame.plotW / count, h = frame.plotH / spec.series.length;
  /** @param row - Source series index. @returns Top edge after applying depth orientation. */
  const top = (row: number) => spec.seriesAxis?.orientation === 'maxMin'
    ? frame.plotY + row * h : frame.plotY + frame.plotH - (row + 1) * h;
  const out: string[] = [];
  for (const [column, row, value] of data) {
    if (column >= count) continue;
    const color = chartHeatColor(value, min, max);
    const style = spec.surfaceWireframe ? `fill="none" stroke="${color}"` : `fill="${color}"`;
    out.push(`<g data-pptx-chart-point="${row}/${column}"><rect x="${frame.plotX + w * column}" y="${top(row)}" width="${w}" height="${h}" ${style}/></g>`);
  }
  const axis = spec.seriesAxis;
  if (axis?.hidden || axis?.tickLabelPos === 'none') return out.join('');
  const skip = Math.max(1, axis?.tickLabelSkip ?? Math.ceil(((axis?.labelStyle?.sizePt ?? 10) * 4 / 3 + 2) / h));
  spec.series.forEach((series, row) => {
    if (row % skip === 0) out.push(label(frame.plotX - 5, top(row) + h / 2, series.name || String(row + 1)));
  });
  return out.join('');
}

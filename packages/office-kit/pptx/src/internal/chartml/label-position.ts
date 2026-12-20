import type { ReadChartSpec } from './types.ts';

/**
 * @param kind - Effective plot kind, including any series override.
 * @param grouping - Grouping as written on this plot.
 * @returns Whether outside-end labels have no valid anchor on this plot.
 */
export function isStackedBarPlot(kind: string, grouping?: string | null): boolean {
  return (kind === 'bar' || kind === 'column') && (grouping === 'stacked' || grouping === 'percentStacked');
}

/**
 * Chart-wide labels are written to every plot, including column groups in combination charts.
 * @param spec - Chart as read or about to be written.
 * @returns Whether an outside-end position would affect a stacked bar or column.
 */
export function hasStackedBarPlot(spec: ReadChartSpec): boolean {
  return spec.series.length === 0 ? isStackedBarPlot(spec.kind, spec.grouping)
    : spec.series.some(series => isStackedBarPlot(series.chartKind ?? spec.kind, spec.grouping));
}

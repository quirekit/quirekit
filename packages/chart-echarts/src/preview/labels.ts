import type { ChartPreviewDataLabels, ChartPreviewNumberFormat, ChartPreviewPieSeries } from "@quirekit/chart";

/** @param value - Number to display. @param format - Authored format. @param percent - Whether the value is a share. @returns Display text. */
function formatNumber(value: number, format: ChartPreviewNumberFormat | undefined, percent: boolean): string {
  const digits = Math.max(0, Math.min(8, Math.trunc(format?.decimals ?? 0)));
  if (percent || format?.percent) {
    return new Intl.NumberFormat("en-US", { style: "percent", useGrouping: format?.useGrouping ?? false,
      minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  }
  if (format === undefined) return String(value);
  return new Intl.NumberFormat("en-US", { useGrouping: format.useGrouping, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
}

/**
 * Composes one slice label in series, category, value and percentage order.
 * @param labels - Authored label parts and separator.
 * @param series - Slice source series, used for the percentage total.
 * @param point - Renderer data point.
 * @returns Label text.
 */
export function composeSliceLabel(labels: ChartPreviewDataLabels, series: ChartPreviewPieSeries,
  point: { readonly name: string; readonly value: number }): string {
  const total = series.values.reduce<number>((sum, value) => sum + (value !== null && value > 0 ? value : 0), 0);
  const parts: string[] = [];
  if (labels.series) parts.push(series.name);
  if (labels.category) parts.push(point.name);
  if (labels.value) parts.push(formatNumber(point.value, labels.numberFormat?.percent ? undefined : labels.numberFormat, false));
  if (labels.percent) parts.push(formatNumber(total > 0 ? point.value / total : 0, labels.numberFormat?.percent ? labels.numberFormat : undefined, true));
  return parts.join(labels.separator);
}

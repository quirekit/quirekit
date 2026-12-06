import type { ChartPreviewCartesianSeries, ChartPreviewMarker } from "@quirekit/chart";

/** Filled renderer geometry for each neutral marker symbol. */
const symbols: Readonly<Record<ChartPreviewMarker["symbol"], string>> = {
  circle: "circle", dot: "circle", square: "rect", dash: "rect", diamond: "diamond", triangle: "triangle",
  x: "path://M1,0L5,4L9,0L10,1L6,5L10,9L9,10L5,6L1,10L0,9L4,5L0,1Z",
  plus: "path://M4,0H6V4H10V6H6V10H4V6H0V4H4Z",
  star: "path://M5,0L6.2,3.8L10,3.8L7,6.1L8.1,10L5,7.6L1.9,10L3,6.1L0,3.8L3.8,3.8Z"
};

/**
 * Resolves series color, connecting line and marker paint into renderer styles.
 * @param series - One bound Cartesian series.
 * @returns Color, line and symbol options shared by the plot and its legend icon.
 */
export function compileSeriesStyle(series: ChartPreviewCartesianSeries) {
  const { color, stroke, marker } = series;
  const lineColor = stroke?.color ?? color;
  const fill = marker?.fill === null ? "transparent" : marker?.fill ?? color;
  const outline = marker?.outline;
  return {
    // Native markers are filled; the renderer's default line symbol is hollow. A
    // markerless line keeps no symbol so its legend key is the line alone.
    symbol: !series.markers && series.dataLabels !== true ? "none" : marker === undefined ? "circle" : symbols[marker.symbol],
    ...(fill === undefined && outline === undefined ? {} : { itemStyle: {
      ...(fill !== undefined && { color: fill }),
      ...(outline === null ? { borderWidth: 0 } : outline ? { borderColor: outline.color, borderWidth: outline.width || 1 } : {})
    } }),
    ...(lineColor === undefined && stroke === undefined ? {} : { lineStyle: {
      ...(lineColor !== undefined && { color: lineColor }),
      ...(stroke?.width !== undefined && { width: stroke.width }),
      ...(stroke?.dash !== undefined && stroke.dash !== "solid" && { type: stroke.dash })
    } })
  };
}

/**
 * Lists legend entries so a markerless line shows only its line in the key.
 * @param series - Cartesian series in plot order.
 * @returns Legend data with the symbol hidden for lines drawn without markers.
 */
export function compileLegendEntries(series: readonly ChartPreviewCartesianSeries[]) {
  return series.map(item => {
    const line = "points" in item ? item.line !== "none" : item.kind === "line";
    return line && !item.markers ? { name: item.name, itemStyle: { opacity: 0 } } : { name: item.name };
  });
}

import type { ChartGrouping, ChartSpec } from "../model/types";

/** Transient, renderer-neutral projection of a preserved chart's cached values. */
export interface ChartPreview extends Pick<ChartSpec, "id" | "revision" | "extent" | "presentation" | "style"> {
  /** Plot data with no editing, workbook, or serialization authority. */
  readonly plot: ChartPreviewPlot;
  /** Authored paint for the chart's outer rectangle, when available. */
  readonly frame?: ChartPreviewPaint;
}

/** Solid outline resolved in the chart's unscaled CSS pixels. */
export interface ChartPreviewOutline {
  /** Opaque CSS color. */
  readonly color: string;
  /** Centered stroke thickness in layout pixels, or zero for a device-pixel hairline. */
  readonly width: number;
}

/** Explicit solid or transparent paint on an imported shape. */
export interface ChartPreviewPaint {
  /** Opaque CSS fill, or null for a transparent surface. Omitted paint inherits. */
  readonly fill?: string | null;
  /** Outline style, or null for no line. Omitted paint inherits. */
  readonly outline?: ChartPreviewOutline | null;
}

/** A manual coordinate measured as a fraction of the chart extent along its axis. */
export interface ChartPreviewLayoutValue {
  /** For an origin, edge means absolute and factor means offset from the automatic placement.
   * For a size, edge means the trailing coordinate and factor means the length. */
  readonly mode: "edge" | "factor";
  /** Proportion of the chart width or height in the specified mode. */
  readonly fraction: number;
}

/** Source layout of a plot within its chart frame. Unspecified components use the automatic plot. */
export interface ChartPreviewPlotLayout {
  /** Horizontal origin. */
  readonly x?: ChartPreviewLayoutValue;
  /** Vertical origin. */
  readonly y?: ChartPreviewLayoutValue;
  /** Width or right edge. */
  readonly width?: ChartPreviewLayoutValue;
  /** Height or bottom edge. */
  readonly height?: ChartPreviewLayoutValue;
}

/** Fixed-precision numeric labels independent of the underlying axis units. */
export interface ChartPreviewNumberFormat {
  /** Fraction digits shown on each tick. */
  readonly decimals: number;
  /** Whether to group thousands in displayed values. */
  readonly useGrouping: boolean;
  /** Whether the source format expresses fractional numbers as percentages. */
  readonly percent?: boolean;
}

/** Line connecting the sampled points of a series. */
export interface ChartPreviewStroke {
  /** Opaque CSS color, when explicitly authored. */
  readonly color?: string;
  /** Stroke width in layout pixels, when explicitly authored. */
  readonly width?: number;
  /** Dash family; omitted strokes are solid. */
  readonly dash?: "solid" | "dashed" | "dotted";
}

/** Explicit symbol drawn at each sampled point. */
export interface ChartPreviewMarker {
  /** Symbol geometry. */
  readonly symbol: "circle" | "square" | "diamond" | "triangle" | "x" | "plus" | "star" | "dash" | "dot";
  /** Symbol diameter in layout pixels, when explicitly authored. */
  readonly size?: number;
  /** Opaque CSS fill, null for transparent, omitted to follow the series color. */
  readonly fill?: string | null;
  /** Symbol outline, null for none, omitted to follow the series color. */
  readonly outline?: ChartPreviewOutline | null;
}

/** Text composed for each data point, in series, category, value and percentage order. */
export interface ChartPreviewDataLabels {
  /** Include the series name. */
  readonly series: boolean;
  /** Include the category label. */
  readonly category: boolean;
  /** Include the value. */
  readonly value: boolean;
  /** Include the share of the series total. */
  readonly percent: boolean;
  /** Text between the parts. */
  readonly separator: string;
  /** Authored number format for values and percentages, when supported. */
  readonly numberFormat?: ChartPreviewNumberFormat;
  /** Placement relative to the slice. */
  readonly position?: "inside" | "outside" | "center";
}

/** An oriented Cartesian axis with either categories or a continuous scale. */
export interface ChartPreviewAxis {
  /** Omitted for continuous scales. */
  readonly categories?: readonly string[];
  /** Explicit visual placement when supplied by the source. */
  readonly position?: "top" | "bottom" | "left" | "right";
  /** Show the axis and its labels. */
  readonly visible: boolean;
  /** Draw major gridlines. */
  readonly gridlines: boolean;
  /** Reverse the direction of values along this axis. */
  readonly reversed?: boolean;
  /** Explicit start of the value scale. */
  readonly min?: number;
  /** Explicit end of the value scale. */
  readonly max?: number;
  /** Finite distance between major ticks, expressed in the coordinates of this axis. */
  readonly interval?: number;
  /** Draw the line at its assigned plot edge so independent scales stay distinct. */
  readonly atEdge?: boolean;
  /** The bound stack has already been normalized to percentage points by the renderer. */
  readonly percent?: boolean;
  /** Authored formatting of numeric labels, when supported. */
  readonly numberFormat?: ChartPreviewNumberFormat;
  /** Axis title text. */
  readonly title?: string;
}

/** Series binding independent of the data dimension and chart kind. */
interface ChartPreviewCartesianBinding {
  /** Series label. */
  readonly name: string;
  /** Index into the horizontal axes. */
  readonly xAxis: number;
  /** Index into the vertical axes. */
  readonly yAxis: number;
  /** Explicit series color, when the source supplies one. */
  readonly color?: string;
  /** Explicit line style for line, area and connected point series. */
  readonly stroke?: ChartPreviewStroke;
  /** Explicit marker style; only drawn when markers are visible. */
  readonly marker?: ChartPreviewMarker;
}

/** Uniformly indexed values for a categorical column, bar, line or area series. */
export interface ChartPreviewCategorySeries extends ChartPreviewCartesianBinding {
  /** Shape drawn for the values. */
  readonly kind: "bar" | "line" | "area";
  /** Series values in source category order. */
  readonly values: readonly (number | null)[];
  /** Stack and normalization policy. */
  readonly grouping: ChartGrouping;
  /** Series of the same plot may stack together. */
  readonly group: number;
  /** Keep the categorical axis on the vertical side. */
  readonly horizontal: boolean;
  /** Controls whether gaps in a line are connected. */
  readonly connectNulls: boolean;
  /** Whether to display the sampled points on a line. */
  readonly markers: boolean;
  /** Explicit value labels for this imported series, independent of marker visibility. */
  readonly dataLabels?: boolean;
  /** Whether to interpolate smoothly between points. */
  readonly smooth: boolean;
}

/** Numerically positioned scatter or bubble series. */
export interface ChartPreviewPointSeries extends ChartPreviewCartesianBinding {
  /** Whether size is an independent input dimension. */
  readonly kind: "scatter" | "bubble";
  /** Sparse points in authored order; bubble points carry a nonnegative size. */
  readonly points: readonly (readonly [x: number, y: number, size?: number] | null)[];
  /** How to connect successive points. */
  readonly line: "none" | "straight" | "smooth";
  /** Whether to mark sampled points. */
  readonly markers: boolean;
  /** Whether to connect across incomplete coordinate pairs. */
  readonly connectNulls?: boolean;
  /** Whether numeric Y labels are shown for these points. */
  readonly dataLabels?: boolean;
  /** Relative diameter multiplier for bubbles. */
  readonly bubbleScale: number;
  /** Whether source sizes represent area. */
  readonly bubbleArea: boolean;
}

/** Cartesian series admitted by the static chart projection. */
export type ChartPreviewCartesianSeries = ChartPreviewCategorySeries | ChartPreviewPointSeries;

/** A named series of values aligned with the plot's shared categories. */
export interface ChartPreviewValues {
  /** Series label. */
  readonly name: string;
  /** Values with positions for sparse source points. */
  readonly values: readonly (number | null)[];
}

/** One independently classified pie or doughnut dataset. */
export interface ChartPreviewPieSeries extends ChartPreviewValues {
  /** Slice labels in matching index order. */
  readonly categories: readonly string[];
  /** Solid paint shared by the series, when explicitly authored. */
  readonly paint?: ChartPreviewPaint;
  /** Optional slice paint keyed by its original cache index. */
  readonly points?: Readonly<Record<number, ChartPreviewPaint>>;
}

/** Arithmetic endpoints of one waterfall column. */
export type ChartPreviewWaterfallPoint = readonly [from: number, to: number, total: boolean];

/** Box statistics with fenced extremes, ordered for a renderer's box primitives. */
export interface ChartPreviewBox {
  /** Low whisker, first quartile, median, third quartile, high whisker. */
  readonly extent: readonly [number, number, number, number, number];
  /** Samples beyond the whiskers when their markers are visible. */
  readonly outliers: readonly number[];
  /** Optional mean marker. */
  readonly mean?: number;
}

/** One node of an area or circular hierarchy. */
export interface ChartPreviewTreeNode {
  /** Label visible within its parent. */
  readonly name: string;
  /** Total of all values in this subtree. */
  readonly value: number;
  /** Subdivision within this node. */
  readonly children?: readonly ChartPreviewTreeNode[];
}

/** Renderer-neutral families supported by the preserved-chart projection. */
export type ChartPreviewPlot =
  | { readonly kind: "cartesian"; readonly xAxes: readonly ChartPreviewAxis[]; readonly yAxes: readonly ChartPreviewAxis[];
      readonly series: readonly ChartPreviewCartesianSeries[] }
  | { readonly kind: "pie" | "doughnut"; readonly series: readonly ChartPreviewPieSeries[];
      /** Show authored category labels beside numeric values. */
      readonly categoryLabels?: boolean;
      /** Composed per-slice labels; takes precedence over categoryLabels and the presentation flag. */
      readonly dataLabels?: ChartPreviewDataLabels;
      /** Proportion of the outer radius occupied by the hole. */
      readonly holeRatio?: number;
      /** Position of the first slice in degrees clockwise from the top of the chart. */
      readonly firstSliceAngle?: number;
      /** Manual position and dimensions of the ring or pie within the frame. */
      readonly layout?: ChartPreviewPlotLayout }
  | { readonly kind: "radar"; readonly categories: readonly string[]; readonly series: readonly ChartPreviewValues[];
      readonly filled: boolean; readonly markers: boolean }
  | { readonly kind: "stock"; readonly categories: readonly string[]; readonly prices: readonly (
      readonly [open: number | null, close: number, low: number, high: number] | null
    )[] }
  | { readonly kind: "heatmap"; readonly categories: readonly string[]; readonly series: readonly ChartPreviewValues[] }
  | { readonly kind: "waterfall"; readonly categories: readonly string[]; readonly points: readonly (ChartPreviewWaterfallPoint | null)[];
      readonly connectors: boolean }
  | { readonly kind: "boxplot"; readonly categories: readonly string[];
      readonly series: readonly { readonly name: string; readonly boxes: readonly (ChartPreviewBox | null)[] }[] }
  | { readonly kind: "treemap" | "sunburst"; readonly children: readonly ChartPreviewTreeNode[] };

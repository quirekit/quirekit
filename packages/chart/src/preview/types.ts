import type { ChartGrouping, ChartSpec } from "../model/types";

/** Transient, renderer-neutral projection of a preserved chart's cached values. */
export interface ChartPreview extends Pick<ChartSpec, "id" | "revision" | "extent" | "presentation" | "style"> {
  /** Plot data with no editing, workbook, or serialization authority. */
  readonly plot: ChartPreviewPlot;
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
  /** The bound series show percentages on this axis. */
  readonly percent?: boolean;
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
  | { readonly kind: "pie" | "doughnut"; readonly series: readonly ChartPreviewPieSeries[] }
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

import type { WorkbookAddress, WorkbookCellResult, WorkbookRange } from "../../model/types";
import type { WorkbookDrawingAnchor } from "../types";

/** Native two-dimensional chart families. */
export type WorkbookChartType = "column" | "bar" | "line" | "area" | "pie" | "doughnut" | "combination" | "scatter";

/** Native XY plot styles specifying the line and sampled points. */
export type WorkbookChartScatterStyle = "marker" | "line" | "lineMarker" | "smooth" | "smoothMarker";

/** Arrangement of multiple series on a common axis. */
export type WorkbookChartGrouping = "standard" | "stacked" | "percentStacked";

/** Treatment of positions that have no numeric value. */
export type WorkbookChartBlankPolicy = "gap" | "zero" | "span";

/** Families that can share the same categorical plot area. */
export type WorkbookChartCombinationSeriesType = "column" | "line" | "area";

/** Value scales available to a combination series. */
export type WorkbookChartValueAxis = "primary" | "secondary";

/** Supported native number formats for combination chart ticks. */
export type WorkbookChartTickFormat = "General" | "0%" | "0.0%" | "0.00%";

/** The shape and scale assigned to a combination series. */
export interface WorkbookChartSeriesPlot {
  /** Shape used for this series. */
  readonly type: WorkbookChartCombinationSeriesType;
  /** Value scale shared with other series assigned to the same axis. */
  readonly axis: WorkbookChartValueAxis;
}

/** One native combination chart drawing group. */
export interface WorkbookChartSeriesGroup extends WorkbookChartSeriesPlot {
  /** Indices into the complete ordered binding. */
  readonly seriesIndices: readonly number[];
}

/** Explicit properties of one value axis. Omitted bounds follow the data range. */
export interface WorkbookChartValueScale {
  /** Fixed lower limit in source numeric units. */
  readonly min?: number;
  /** Fixed upper limit in source numeric units. */
  readonly max?: number;
  /** Label format. Percentages display fractions without modifying values. */
  readonly format?: WorkbookChartTickFormat;
}

/** Persisted options for explicitly configured numeric axes. */
export interface WorkbookChartValueAxes {
  /** Left value axis. */
  readonly primary?: WorkbookChartValueScale;
  /** Right value axis, if a plotted series uses it. */
  readonly secondary?: WorkbookChartValueScale;
  /** Horizontal numeric scale of an XY chart. */
  readonly horizontal?: WorkbookChartValueScale;
}

/** One series bound to an ordered, one-dimensional range. */
export interface WorkbookChartSeries {
  /** Exact vector of values, preserving blank positions. */
  readonly values: WorkbookRange;
  /** Matched horizontal values of an XY series. Omission uses one-based positions. */
  readonly xValues?: WorkbookRange | undefined;
  /** Static label used when no name cell is bound. */
  readonly name?: string | undefined;
  /** Workbook cell whose current value names the series. */
  readonly nameCell?: WorkbookAddress | undefined;
  /** Combination plot assignment. Ordinary charts share their parent chart type and axis. */
  readonly plot?: WorkbookChartSeriesPlot | undefined;
}

/** Live references independent of drawing type and worksheet placement. */
export interface WorkbookChartBinding {
  /** Category cells with the same length as the value vectors. */
  readonly categories?: WorkbookRange | undefined;
  /** Ordered value series. */
  readonly series: readonly WorkbookChartSeries[];
}

/** Authored worksheet chart with references to the canonical workbook. */
export interface WorkbookChart {
  /** Globally unique drawing identity. */
  readonly id: string;
  /** Owner and rectangle independent of scroll, zoom, and filtering. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Explicit paint order for sheets with more than one kind of drawing. */
  readonly order?: number | undefined;
  /** Native family. */
  readonly type: WorkbookChartType;
  /** XY line and marker style, omitted for other chart families. */
  readonly scatterStyle?: WorkbookChartScatterStyle | undefined;
  /** Arrangement of points in multiple value series. */
  readonly grouping: WorkbookChartGrouping;
  /** Plain display title, empty to hide it. */
  readonly title: string;
  /** Position of the legend, or its absence. */
  readonly legend: "none" | "top" | "bottom" | "left" | "right";
  /** Whether the chart displays numeric labels. */
  readonly dataLabels: boolean;
  /** Treatment of blank cells and nonnumeric results. */
  readonly blankPolicy: WorkbookChartBlankPolicy;
  /** Whether to plot source cells in hidden rows or columns. */
  readonly showHidden: boolean;
  /** Explicit bounds and tick formats for combination and XY charts. */
  readonly valueAxes?: WorkbookChartValueAxes;
  /** Category and numeric vectors from committed worksheet cells. */
  readonly binding: WorkbookChartBinding;
}

/** Canonical options updated by a chart command. */
export type WorkbookChartPatch = Partial<Omit<WorkbookChart, "id">>;

/** Chart action resolved from input options and the command's target. */
export type WorkbookChartAction =
  | { readonly kind: "create"; readonly value: WorkbookChart }
  | { readonly kind: "update"; readonly id: string; readonly patch: WorkbookChartPatch }
  | { readonly kind: "delete"; readonly id: string };

/** Exact reversible change for a chart, independent of cell edits. */
export interface WorkbookChartChange {
  /** Identity through undo, replay, and review. */
  readonly id: string;
  /** Previous settings, or null for an insertion. */
  readonly before: WorkbookChart | null;
  /** Position in the drawing order before the change, or null when absent. */
  readonly beforeIndex: number | null;
  /** Committed settings, or null for a deletion. */
  readonly after: WorkbookChart | null;
  /** Position in the drawing order after the change, or null when absent. */
  readonly afterIndex: number | null;
}

/** Layout of a rectangular range interpreted as chart bindings. */
export interface WorkbookChartRangeLayout {
  /** Which axis partitions the rectangle into separate series. */
  readonly seriesBy?: "rows" | "columns" | undefined;
  /** Skip the first point as the series name. */
  readonly headers?: boolean | undefined;
  /** Interpret the first series-aligned vector as category labels. */
  readonly categories?: boolean | undefined;
}

/** Workbook cell and visibility facts from one committed revision. */
export interface WorkbookChartPointReader {
  /** @param address - Referenced position. @returns Literal or calculated result and formula dependency. */
  read(address: WorkbookAddress): { readonly result: WorkbookCellResult; readonly formula?: boolean };
  /** @param address - Referenced position. @returns Whether the row or column is hidden. */
  hidden?(address: WorkbookAddress): boolean;
}

/** Values used by native caches and the chart renderer. */
export interface WorkbookChartData {
  /** Ordered categories, including missing labels. */
  readonly categories: readonly string[];
  /** Ordered series with optional points at the corresponding category positions. */
  readonly series: readonly {
    /** Resolved series label. */
    readonly name: string;
    /** Numeric points or gaps in source order. */
    readonly values: readonly (number | null)[];
    /** Matched horizontal numeric coordinates or gaps for an XY plot. */
    readonly xValues?: readonly (number | null)[] | undefined;
  }[];
  /** Whether other input edits may affect any of these values through a formula. */
  readonly hasFormula: boolean;
}

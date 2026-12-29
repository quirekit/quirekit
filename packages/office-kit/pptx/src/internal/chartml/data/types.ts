import type { XmlElement } from '../../xml/index.ts';

/** Categories supported for explicit changes of chart type. */
export type ChartDataKind = 'bar' | 'column' | 'line' | 'area' | 'pie' | 'doughnut' | 'radar' | 'scatter' | 'bubble';

/** One series in a data edit. */
export interface ChartDataSeries {
  /** The new label, independent of series identity. */
  readonly name: string;
  /** A value per category, or the Y coordinates of an XY series. */
  readonly values: ReadonlyArray<number | null>;
  /** Independent X coordinates of a scatter or bubble series. */
  readonly xValues?: ReadonlyArray<number | null>;
  /** Text in an imported X channel. Its positions are ordinal and its cell spelling must be retained. */
  readonly xLabels?: readonly string[];
  /** Point magnitudes for a bubble chart. */
  readonly bubbleSizes?: ReadonlyArray<number | null>;
  /** Original zero-based series position. Null inserts a new series. Omit for name-based matching. */
  readonly sourceIndex?: number | null;
}

/** Native data edit. Omitted fields retain the chart's own values. */
export interface ChartData {
  /** Optional change of plot kind. XY conversions use the full chart specification. */
  readonly kind?: ChartDataKind;
  /** Shared labels, empty or omitted for XY charts. */
  readonly categories?: readonly string[];
  /** All plotted series, including unchanged ones. */
  readonly series?: readonly ChartDataSeries[];
}

/** The original plot group owns axes and the individual series owns its formatting. */
export interface SeriesBinding {
  /** Existing plot group. */
  group: XmlElement;
  /** Retained or newly allocated series element. */
  element: XmlElement;
  /** Source series before the edit, absent on insert. */
  previous?: ChartDataSeries;
  /** Validated sheet values. */
  data: ChartDataSeries;
}

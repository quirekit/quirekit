import type { WorkbookTableOptions } from "../types";

/** Units for advancing the timeline from its last historical value. */
export type WorkbookForecastCadence = "periods" | "days" | "months";

/** Native linear forecast with configurable source fields and horizon. */
export interface WorkbookForecastOptions extends WorkbookTableOptions {
  /** Absolute column letter with increasing numeric periods or Excel dates. */
  readonly timeColumn: string;
  /** Absolute column letter with a numeric value for each period. */
  readonly valueColumn: string;
  /** Number of future points. Defaults to two. */
  readonly periods?: number | undefined;
  /** Timeline units. Defaults to numerical periods. */
  readonly cadence?: WorkbookForecastCadence | undefined;
  /** Positive step. Months default to one. Other units use the first observed interval for a seasonal fit or the last interval for a linear fit. */
  readonly step?: number | undefined;
  /** Preferred name of the result worksheet. */
  readonly name?: string | undefined;
  /** Whether to create a native line chart. Defaults to true. */
  readonly chart?: boolean | undefined;
  /** Optional number of observations in a repeating cycle on an equally spaced timeline. */
  readonly seasonalPeriod?: number | undefined;
  /** Optional coverage of each future observation, expressed as a proportion. */
  readonly confidenceLevel?: number | undefined;
}

/** One future period, preview value, and corresponding output position. */
export interface WorkbookForecastPoint {
  /** Zero-based row in the projected result worksheet. */
  readonly row: number;
  /** Original numeric period or workbook date serial. */
  readonly time: number;
  /** Readable period or calendar date for review. */
  readonly label: string;
  /** Forecast computed from current historical inputs for the preview. */
  readonly value: number;
  /** Lower prediction bound, when requested. */
  readonly lower?: number | undefined;
  /** Upper prediction bound, when requested. */
  readonly upper?: number | undefined;
}

/** Chart data vectors within a generated result worksheet. */
export interface WorkbookForecastChartData {
  /** First zero-based row in the chart, excluding the worksheet header. */
  readonly startRow: number;
  /** Last forecast row covered by the chart. */
  readonly endRow: number;
  /** Column containing the categories or readable calendar labels. */
  readonly categories: number;
}

/** Detached preview and native chart placement data. */
export interface WorkbookForecastOutput {
  /** Assumption used to advance the series. */
  readonly cadence: WorkbookForecastCadence;
  /** Epoch used for date-valued periods. */
  readonly dateSystem: "1900" | "1904";
  /** Computed interval in those units. */
  readonly step: number;
  /** Future points in the same order as the worksheet. */
  readonly points: readonly WorkbookForecastPoint[];
  /** Number of periods per cycle, when fitted with seasonal effects. */
  readonly seasonalPeriod?: number | undefined;
  /** Coverage used for the displayed prediction bounds. */
  readonly confidenceLevel?: number | undefined;
  /** Result columns containing the lower and upper prediction bounds. */
  readonly bounds?: readonly [lower: number, upper: number] | undefined;
  /** Data vectors for an optional chart. */
  readonly chart?: WorkbookForecastChartData | undefined;
}

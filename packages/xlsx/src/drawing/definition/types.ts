import type {
  WorkbookChartGrouping, WorkbookChartScatterStyle, WorkbookChartSeriesPlot, WorkbookChartType, WorkbookChartValueAxes
} from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";

/** Native series in authoring order. */
export interface XlsxChartDefinitionSeries {
  /** Series element with its title, data references and caches. */
  readonly node: Element;
  /** Chart type and value axis for a combination series. */
  readonly plot?: WorkbookChartSeriesPlot;
}

/** Plot data admitted as a candidate for the structural write-back comparison. */
export interface XlsxChartDefinitionPlots {
  /** User-facing chart family. */
  readonly type: WorkbookChartType;
  /** Arrangement supported consistently by the native groups. */
  readonly grouping: WorkbookChartGrouping;
  /** Line and marker presentation of an XY plot. */
  readonly scatterStyle?: WorkbookChartScatterStyle;
  /** Common numeric label visibility. */
  readonly dataLabels: boolean;
  /** Exact global series sequence (which can differ from XML group order). */
  readonly series: readonly XlsxChartDefinitionSeries[];
  /** Authored numeric formats and scaling. */
  readonly valueAxes?: WorkbookChartValueAxes;
}

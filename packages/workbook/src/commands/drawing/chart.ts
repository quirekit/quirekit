import { Type, type Static } from "typebox";
import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../../model/error";
import { parseWorkbookRange, workbookRangeSize } from "../../model/range";
import {
  workbookChartCombinationSeriesTypes, workbookChartTickFormats, workbookChartValueAxes
} from "../../presentation/chart/combination";
import { bindWorkbookChartRange } from "../../presentation/chart/data";
import {
  defaultWorkbookChartAnchor, maximumWorkbookChartSeries, maximumWorkbookChartText, workbookChartBlankPolicies,
  workbookChartGroupings, workbookChartLegends, workbookChartTypes
} from "../../presentation/chart/model";
import { workbookChartScatterStyles } from "../../presentation/chart/scatter";
import type { WorkbookChartBinding } from "../../presentation/chart/types";
import { defineWorkbookCommand } from "../definition";
import { resolveWorkbookDrawingPosition, workbookDrawingPositionSchema } from "./schema";

const id = Type.String({ description: "Chart ID from the workbook directory. For a new chart, use a new UUID or omit it." });
const family = Type.Union(workbookChartTypes.map(value => Type.Literal(value)));
const targetRef = Type.Object({
  sheetId: Type.String({ minLength: 1, description: "Stable worksheet ID from the workbook directory." }),
  range: Type.String({ description: "A1 reference within that worksheet." })
}, { additionalProperties: false });
const plot = Type.Object({
  type: Type.Union(workbookChartCombinationSeriesTypes.map(value => Type.Literal(value))),
  axis: Type.Union(workbookChartValueAxes.map(value => Type.Literal(value)))
}, { additionalProperties: false, description: "Series shape and value axis when the chart type is combination." });
const scale = Type.Object({
  min: Type.Optional(Type.Number({ description: "Minimum in source numeric units. Omit for automatic scaling." })),
  max: Type.Optional(Type.Number({ description: "Maximum in source numeric units. Omit for automatic scaling." })),
  format: Type.Optional(Type.Union(workbookChartTickFormats.map(value => Type.Literal(value)),
    { description: "Native tick format. For percentages pass fractional data, for example 0.25 for 25%." }))
}, { additionalProperties: false });
const binding = Type.Object({
  categories: Type.Optional(targetRef),
  series: Type.Array(Type.Object({
    name: Type.Optional(Type.String({ maxLength: maximumWorkbookChartText, description: "Literal series label used when there is no nameCell." })),
    nameCell: Type.Optional(Type.Object(targetRef.properties, { additionalProperties: false,
      description: "One cell for a live series label. If both fields are supplied, the title cell takes precedence." })),
    values: targetRef,
    xValues: Type.Optional(Type.Object(targetRef.properties, { additionalProperties: false,
      description: "Scatter series horizontal values, one row or column with the same number of cells as values (Y). Omit for one-based point indexes." })),
    plot: Type.Optional(plot)
  }, { additionalProperties: false }), { minItems: 1, maxItems: maximumWorkbookChartSeries })
}, { additionalProperties: false, description: "Use one row or column per vector. Category charts share one category vector. Scatter charts bind each series' own X and Y with matching lengths." });
const options = {
  title: Type.Optional(Type.String({ maxLength: maximumWorkbookChartText })),
  grouping: Type.Optional(Type.Union(workbookChartGroupings.map(value => Type.Literal(value)))),
  scatterStyle: Type.Optional(Type.Union(workbookChartScatterStyles.map(value => Type.Literal(value)), {
    description: "Scatter display style. marker shows only points; line and smooth omit markers; lineMarker and smoothMarker show both."
  })),
  legend: Type.Optional(Type.Union(workbookChartLegends.map(value => Type.Literal(value)))),
  dataLabels: Type.Optional(Type.Boolean()),
  blankPolicy: Type.Optional(Type.Union(workbookChartBlankPolicies.map(value => Type.Literal(value)))),
  showHidden: Type.Optional(Type.Boolean()),
  position: Type.Optional(workbookDrawingPositionSchema),
  valueAxes: Type.Optional(Type.Object({ primary: Type.Optional(scale), secondary: Type.Optional(scale), horizontal: Type.Optional(scale) },
    { additionalProperties: false, description: "Numeric axis settings. For a scatter chart use horizontal for X and primary for Y. For a combination chart use primary and secondary. An empty object restores automatic settings." })),
  binding: Type.Optional(binding)
};

/** @param input - Data references explicitly supplied by the caller. @returns Ordered canonical chart bindings. */
function resolveBinding(input: Static<typeof binding>): WorkbookChartBinding {
  /** @param reference - Sheet ID and vector. @returns Canonical workbook range. */
  const range = ({ sheetId, range }: Static<typeof targetRef>) => parseWorkbookRange(sheetId, range);
  return {
    ...(input.categories && { categories: range(input.categories) }),
    series: input.series.map(({ name, nameCell, values, xValues, plot }) => {
      const label = nameCell && range(nameCell);
      if (label && workbookRangeSize(label) !== 1) throw new WorkbookError("invalid-input", "Set each chart series nameCell to one cell, such as B1.");
      // The worksheet reference is the authority for a live label. Store one native title source.
      const title = label ? { nameCell: { sheetId: label.sheetId, row: label.startRow, column: label.startColumn } }
        : name !== undefined ? { name } : {};
      return { values: range(values), ...(xValues && { xValues: range(xValues) }), ...title, ...(plot && { plot }) };
    })
  };
}

/** Native chart actions accessible to the UI, SDK and central edit tool. */
export const workbookChartCommands = {
  createChart: defineWorkbookCommand({
    target: "range", category: "Charts",
    description: "Insert a native chart on the target worksheet. Use one createChart operation per worksheet and submit them together. Target the source data for automatic placement nearby. Set params.position.from and params.position.to for exact chart corners. The source rectangle defaults to series in columns with a header row and a category column when they fit. Use binding for explicit vectors. For scatter charts, the first category vector supplies shared numeric X values; explicit series can instead pass xValues alongside values (Y). For a live series name, pass a single nameCell. Pie and doughnut require one value series. Combination charts need two or more series in distinct type/axis groups, at least one on the primary axis. By default the last series is a secondary-axis line and others are primary columns.",
    params: Type.Object({ id: Type.Optional(id), type: family, ...options,
      dataLayout: Type.Optional(Type.Object({
        seriesBy: Type.Optional(Type.Union([Type.Literal("rows"), Type.Literal("columns")])),
        headers: Type.Optional(Type.Boolean()), categories: Type.Optional(Type.Boolean())
      }, { additionalProperties: false })) }, { additionalProperties: false, examples: [
        { type: "column", title: "Amounts by customer", dataLayout: { headers: true, categories: true } },
        { type: "pie", title: "Amounts by category", binding: { categories: { sheetId: "summary", range: "A2:A5" },
          series: [{ nameCell: { sheetId: "summary", range: "B1" }, values: { sheetId: "summary", range: "B2:B5" } }] } },
        { type: "scatter", title: "Pressure by elapsed time", binding: {
          series: [{ xValues: { sheetId: "readings", range: "A2:A5" }, values: { sheetId: "readings", range: "B2:B5" } }] } }
      ] }),
    run({ target, editChart }, { id, binding, position, dataLayout, ...settings }) {
      editChart({ kind: "create", value: {
        title: "", legend: "bottom", grouping: "standard", dataLabels: false, blankPolicy: "gap", showHidden: false, ...settings,
        id: id ?? uuidv4(), anchor: position ? resolveWorkbookDrawingPosition(target.sheetId, position) : defaultWorkbookChartAnchor(target),
        binding: binding ? resolveBinding(binding) : bindWorkbookChartRange(target, dataLayout)
      } });
    }
  }),
  updateChart: defineWorkbookCommand({
    target: "range", category: "Charts",
    description: "Edit a chart on the target worksheet. Use the chart target returned by the directory as the operation target and its ID as params.id. Set its title, chart type, legend, data bindings or two chart corners. Omitted properties are kept. To change a combination series plot or scatter series X or Y references, copy the full binding and edit that series. Configure numeric scales with valueAxes.",
    params: Type.Object({ id, type: Type.Optional(family), ...options }, { additionalProperties: false }),
    run({ target, editChart }, { id, binding, position, ...settings }) {
      editChart({ kind: "update", id, patch: {
        ...settings, ...(settings.type === "scatter" && settings.grouping === undefined && { grouping: "standard" }),
        ...(binding && { binding: resolveBinding(binding) }), ...(position && { anchor: resolveWorkbookDrawingPosition(target.sheetId, position) })
      } });
    }
  }),
  deleteChart: defineWorkbookCommand({
    target: "range", category: "Charts",
    description: "Remove a native chart on the target worksheet and keep all source cells. Supply the chart ID from the workbook directory.",
    params: Type.Object({ id }, { additionalProperties: false }),
    run({ editChart }, params) { editChart({ kind: "delete", id: params.id }); }
  })
};

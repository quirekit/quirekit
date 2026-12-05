import { Type } from "typebox";
import { workbookChartValueAxes } from "../chart/combination";

/** Layout palettes available in the dashboard workspace. */
export const workbookDashboardThemes = ["paper", "jade", "blue", "ink"] as const;
/** Built-in dashboard images available to every workbook host. */
export const workbookDashboardBackgroundImages = ["mist", "tide", "dunes", "night"] as const;
/** Independent chart families supported by dashboard cards. */
export const workbookDashboardChartTypes = ["column", "bar", "line", "pie", "combination"] as const;
/** Reductions available for a data field or chart series. */
export const workbookDashboardAggregates = ["sum", "count", "average", "min", "max", "distinct"] as const;
/** Number of tiles admitted in one board. */
export const maximumWorkbookDashboardComponents = 24;
/** Overall bound on source cells read by a board. */
export const maximumWorkbookDashboardCells = 200_000;
/** Maximum category positions in one plot. */
export const maximumWorkbookDashboardPoints = 1_000;

export const dashboardIdSchema = Type.String({ pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$" });
const color = Type.String({ pattern: "^#[0-9a-fA-F]{6}$" });
const field = Type.Integer({ minimum: 0, description: "Zero-based field within the selected range, along columns unless fieldsBy is rows." });
const plot = Type.Optional(Type.Object({ type: Type.Enum(["column", "line"]), axis: Type.Enum(workbookChartValueAxes) }, {
  additionalProperties: false,
  description: "Combination charts only. Omit for individual chart types and metrics. Without a plot the last combination series is a secondary-axis line."
}));
const measure = Type.Union([
  Type.Object({ kind: Type.Literal("records"), plot }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("field"), field, aggregate: Type.Enum(workbookDashboardAggregates), plot }, { additionalProperties: false })
]);
const source = Type.Union([Type.Null(), Type.Object({
  sheetId: Type.String({ minLength: 1, maxLength: 255, description: "Source worksheet ID from the document directory." }),
  range: Type.String({ minLength: 1, maxLength: 32, description: "Rectangular A1 range with headers on the first row or column." }),
  fieldsBy: Type.Optional(Type.Enum(["columns", "rows"])),
  includeHidden: Type.Optional(Type.Boolean())
}, { additionalProperties: false })]);
const tile = {
  title: Type.String({ maxLength: 120 }),
  width: Type.Optional(Type.Enum(["third", "half", "full"])),
  height: Type.Optional(Type.Enum(["short", "standard", "tall"]))
};
const components = [
  Type.Object({ ...tile, kind: Type.Literal("text"), text: Type.String({ maxLength: 4000 }) }, { additionalProperties: false }),
  Type.Object({ ...tile, kind: Type.Literal("metric"), source, measure, caption: Type.Optional(Type.String({ maxLength: 120 })),
    format: Type.Optional(Type.Object({ style: Type.Enum(["number", "percent", "currency"]),
      digits: Type.Integer({ minimum: 0, maximum: 6 }), grouping: Type.Boolean() }, { additionalProperties: false }))
  }, { additionalProperties: false }),
  Type.Object({ ...tile, kind: Type.Literal("chart"), source, chartType: Type.Enum(workbookDashboardChartTypes),
    category: Type.Union([field, Type.Null()]), subtotal: Type.Boolean(),
    measures: Type.Array(measure, { minItems: 1, maxItems: 8 }),
    sort: Type.Optional(Type.Object({ by: Type.Enum(["category", "value"]), direction: Type.Enum(["asc", "desc"]),
      series: Type.Optional(Type.Integer({ minimum: 0, maximum: 7 })) }, { additionalProperties: false })),
    legend: Type.Optional(Type.Boolean()), dataLabels: Type.Optional(Type.Boolean())
  }, { additionalProperties: false })
] as const;

/** Shape accepted from hand edits and the assistant, without an existing component identity. */
export const workbookDashboardComponentDraftSchema = Type.Union([...components]);
/** Checkpoint counterpart, with immutable identities assigned at insertion. */
export const workbookDashboardComponentSchema = Type.Union(components.map(component =>
  Type.Object({ ...component.properties, id: dashboardIdSchema }, { additionalProperties: false })));

/** Options on the dashboard itself. Omitted settings use the workbench defaults. */
export const workbookDashboardSettingsSchema = Type.Object({
  title: Type.Optional(Type.String({ maxLength: 120 })),
  showTitle: Type.Optional(Type.Boolean()),
  theme: Type.Optional(Type.Enum(workbookDashboardThemes)),
  background: Type.Optional(Type.Union([color, Type.Null()])),
  backgroundImage: Type.Optional(Type.Union([Type.Enum(workbookDashboardBackgroundImages), Type.Null()], {
    description: "Built-in background preset: mist (薄雾), tide (碧波), dunes (沙丘), or night (夜幕). Pass the preset name directly. Set null to show the solid background. Omit to preserve the current image."
  }))
}, { additionalProperties: false });

/** Stored or transmitted board. */
export const workbookDashboardSchema = Type.Object({
  ...workbookDashboardSettingsSchema.properties,
  components: Type.Array(workbookDashboardComponentSchema, { maxItems: maximumWorkbookDashboardComponents })
}, { additionalProperties: false });

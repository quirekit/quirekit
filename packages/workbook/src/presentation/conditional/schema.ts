import { Type } from "typebox";
import { workbookConditionalIconSetSizes } from "./icon-set-presets";
import type { WorkbookConditionalOperator, WorkbookConditionalTextOperator } from "./types";

/** Number operators supported by native literal comparisons. */
export const workbookConditionalOperators = [
  "equal", "notEqual", "greaterThan", "greaterThanOrEqual", "lessThan", "lessThanOrEqual", "between", "notBetween"
] as const satisfies readonly WorkbookConditionalOperator[];

/** Native text comparisons, in authoring order. */
export const workbookConditionalTextOperators = [
  "contains", "notContains", "beginsWith", "endsWith"
] as const satisfies readonly WorkbookConditionalTextOperator[];

/** SpreadsheetML text comparison operand limit. */
export const workbookConditionalTextLimit = 255;

/** Number of rules per worksheet. */
export const maximumWorkbookConditionalFormats = 128;

/** Number of separate regions in one native rule. */
export const maximumWorkbookConditionalRanges = 128;

const rgb = Type.String({ pattern: "^#[0-9a-fA-F]{6}$", description: "Opaque sRGB as #RRGGBB." });
const percentage = Type.Number({ minimum: 0, maximum: 100 });
const percentTypes = Type.Union([Type.Literal("percent"), Type.Literal("percentile")]);
const formula = Type.String({ pattern: "^=", minLength: 2, maxLength: 8192,
  description: "Worksheet formula at the upper-left cell of the first range." });
const text = Type.Object({
  kind: Type.Literal("text"),
  operator: Type.Union(workbookConditionalTextOperators.map(operator => Type.Literal(operator))),
  operand: Type.Union([
    Type.Object({ kind: Type.Literal("literal"), value: Type.String({ minLength: 1, maxLength: workbookConditionalTextLimit,
      description: "Comparison text. Contains and notContains recognize * and ? as wildcards and ~ as their escape." }) }, { additionalProperties: false }),
    Type.Object({ kind: Type.Literal("formula"), formula }, { additionalProperties: false })
  ])
}, { additionalProperties: false });
const barBound = Type.Union([
  Type.Object({ type: Type.Union([Type.Literal("automatic"), Type.Literal("extreme")]) }, { additionalProperties: false }),
  Type.Object({ type: Type.Literal("number"), value: Type.Number() }, { additionalProperties: false }),
  Type.Object({ type: percentTypes, value: percentage }, { additionalProperties: false }),
  Type.Object({ type: Type.Literal("formula"), formula }, { additionalProperties: false })
], { description: "Automatic (includes zero), extreme, fixed number, percent, percentile or a numeric formula threshold." });
const bar = Type.Object({
  kind: Type.Literal("dataBar"), minimum: barBound, maximum: barBound, color: rgb,
  negativeColor: Type.Optional(rgb), axis: Type.Union([Type.Literal("automatic"), Type.Literal("middle"), Type.Literal("none")]),
  axisColor: Type.Optional(rgb), gradient: Type.Boolean(), showValue: Type.Boolean(),
  minLength: Type.Optional(Type.Integer({ minimum: 0, maximum: 100 })), maxLength: Type.Optional(Type.Integer({ minimum: 0, maximum: 100 }))
}, { additionalProperties: false });
const colorStop = Type.Union([
  Type.Object({ type: Type.Union([Type.Literal("minimum"), Type.Literal("maximum")]), color: rgb }, { additionalProperties: false }),
  Type.Object({ type: Type.Literal("number"), value: Type.Number(), color: rgb }, { additionalProperties: false }),
  Type.Object({ type: percentTypes, value: percentage, color: rgb }, { additionalProperties: false }),
  Type.Object({ type: Type.Literal("formula"), formula, color: rgb }, { additionalProperties: false })
]);
const colorScale = Type.Object({
  kind: Type.Literal("colorScale"), stops: Type.Array(colorStop, { minItems: 2, maxItems: 3,
    description: "Low, optional middle, and high colors. Minimum and maximum are allowed only at their respective ends." })
}, { additionalProperties: false });
const iconThreshold = Type.Union([
  Type.Object({ type: Type.Literal("number"), value: Type.Number(), inclusive: Type.Boolean() }, { additionalProperties: false }),
  Type.Object({ type: percentTypes, value: percentage, inclusive: Type.Boolean() }, { additionalProperties: false }),
  Type.Object({ type: Type.Literal("formula"), formula, inclusive: Type.Boolean() }, { additionalProperties: false })
]);
const iconSet = Type.Object({
  kind: Type.Literal("iconSet"),
  set: Type.Union(Object.keys(workbookConditionalIconSetSizes).map(set => Type.Literal(set))),
  thresholds: Type.Array(iconThreshold, { minItems: 2, maxItems: 4,
    description: "Ascending thresholds above the lowest icon. For inclusive true use >=, otherwise use >. Provide 2 for a 3-icon set, 3 for 4, or 4 for 5." }),
  reverse: Type.Boolean(), showValue: Type.Boolean()
}, { additionalProperties: false });

/** Available conditional style overrides, independent of base cell styles. */
export const workbookConditionalStyleSchema = Type.Object({
  background: Type.Optional(rgb), color: Type.Optional(rgb), bold: Type.Optional(Type.Boolean()),
  italic: Type.Optional(Type.Boolean()), underline: Type.Optional(Type.Boolean()), strike: Type.Optional(Type.Boolean())
}, { additionalProperties: false });

/** Shared schema for a conditional rule's value-dependent test. */
export const workbookConditionalPredicateSchema = Type.Union([
  Type.Object({ kind: Type.Union([Type.Literal("duplicate"), Type.Literal("unique")]) }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("number"), operator: Type.Union(workbookConditionalOperators.map(operator => Type.Literal(operator))),
    first: Type.Number(), second: Type.Optional(Type.Number({ description: "Required for between and notBetween." })) }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("rank"), bottom: Type.Boolean(), percent: Type.Boolean(),
    count: Type.Integer({ minimum: 1, maximum: 1000 }) }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("average"), below: Type.Boolean(), inclusive: Type.Boolean() }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("formula"), formula }, { additionalProperties: false }),
  text, bar, colorScale, iconSet
]);

/** Stable identity of one native rule within a worksheet. */
export const workbookConditionalIdSchema = Type.String({ pattern: "^[A-Za-z0-9_-]{1,128}$" });

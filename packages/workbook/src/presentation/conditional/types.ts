import type { WorkbookRange } from "../../model/types";
import type { WorkbookBorderSide, WorkbookCellAppearance } from "../types";
import type { workbookConditionalIconSetSizes } from "./icon-set-presets";

/** Literal comparisons available in a conditional format. */
export type WorkbookConditionalOperator = "equal" | "notEqual" | "greaterThan" | "greaterThanOrEqual"
  | "lessThan" | "lessThanOrEqual" | "between" | "notBetween";

/** Text comparison supported by a native worksheet rule. */
export type WorkbookConditionalTextOperator = "contains" | "notContains" | "beginsWith" | "endsWith";

/** Comparison text authored directly or computed at the evaluated cell. */
export type WorkbookConditionalTextOperand = { readonly kind: "literal"; readonly value: string }
  | { readonly kind: "formula"; readonly formula: string };

/** A text comparison anchored at the first authored region. */
export interface WorkbookConditionalText {
  /** Native text highlighter. */
  readonly kind: "text";
  /** Comparison against the cell result. */
  readonly operator: WorkbookConditionalTextOperator;
  /** Literal or relative formula providing the comparison text. */
  readonly operand: WorkbookConditionalTextOperand;
}

/** A fixed value, a percentage of the value domain or a percentile of its population. */
export type WorkbookConditionalNumericBound = { readonly type: "number" | "percent" | "percentile"; readonly value: number };

/** Numeric threshold authored as a formula at the rule's first region. */
export type WorkbookConditionalFormulaBound = { readonly type: "formula"; readonly formula: string };

/** Source of one data bar threshold. Extreme selects the minimum or maximum according to its position. */
export type WorkbookConditionalBarBound = { readonly type: "automatic" | "extreme" }
  | WorkbookConditionalNumericBound | WorkbookConditionalFormulaBound;

/** A threshold with an opaque sRGB color at that point of the scale. */
export type WorkbookConditionalColorStop = ({ readonly type: "minimum" | "maximum" } | WorkbookConditionalNumericBound | WorkbookConditionalFormulaBound)
  & { readonly color: string };

/** Reads one calculated threshold at the current revision.
 * @param ruleId - Worksheet rule that owns the expression. @param formula - Authored expression with its leading equals sign.
 * @returns A finite number, null for a resolved nonnumeric result, or undefined while unavailable. */
export type WorkbookConditionalThresholdReader = (ruleId: string, formula: string) => number | null | undefined;

/** Background gradient evaluated over the numeric values of a conditional range. */
export interface WorkbookConditionalColorScale {
  /** Native color scale rule. */
  readonly kind: "colorScale";
  /** Two endpoints, optionally with a middle stop between them. */
  readonly stops: readonly WorkbookConditionalColorStop[];
}

/** SpreadsheetML identity of an available worksheet icon family. */
export type WorkbookConditionalIconSetName = keyof typeof workbookConditionalIconSetSizes;

/** Value that admits a cell to the corresponding icon level. */
export type WorkbookConditionalIconThreshold = (WorkbookConditionalNumericBound | WorkbookConditionalFormulaBound) & {
  /** Whether a value exactly equal to this threshold enters the higher level. */
  readonly inclusive: boolean;
};

/** Icon appearances and ascending numeric thresholds for one conditional format. */
export interface WorkbookConditionalIconSet {
  /** Native icon-set rule. */
  readonly kind: "iconSet";
  /** Preset with three, four, or five icons. */
  readonly set: WorkbookConditionalIconSetName;
  /** Entry point into every level after the lowest, in increasing order. */
  readonly thresholds: readonly WorkbookConditionalIconThreshold[];
  /** Assign the last icon to the lowest level and so on. */
  readonly reverse: boolean;
  /** Keep the original formatted value beside its icon. */
  readonly showValue: boolean;
}

/** Which glyph in a native condition preset is used for a display or comparison. */
export interface WorkbookConditionalIconIdentity {
  /** Native family identity. */
  readonly set: WorkbookConditionalIconSetName;
  /** Zero-based icon index in the native preset, from lowest to highest. */
  readonly index: number;
}

/** The effective icon and value visibility at one physical cell. */
export interface WorkbookConditionalIcon extends WorkbookConditionalIconIdentity {
  /** Keep the original formatted value beside its icon. */
  readonly showValue: boolean;
}

/** Numeric distribution over every region in a conditional rule. */
export interface WorkbookConditionalDistribution {
  /** Lowest finite value. */
  readonly minimum: number;
  /** Highest finite value. */
  readonly maximum: number;
  /** Sorted values when a percentile needs them. */
  readonly samples: readonly number[];
}

/** Zero-axis position or a continuous left-to-right scale without an axis. */
export type WorkbookConditionalBarAxis = "automatic" | "middle" | "none";

/** Cell-relative magnitude chart over the numeric values of a conditional range. */
export interface WorkbookConditionalDataBar {
  /** Native data bar rule. */
  readonly kind: "dataBar";
  /** Empty or shortest bar threshold. */
  readonly minimum: WorkbookConditionalBarBound;
  /** Full or longest bar threshold. */
  readonly maximum: WorkbookConditionalBarBound;
  /** Positive bar color as opaque sRGB. */
  readonly color: string;
  /** Optional distinct negative bar color. */
  readonly negativeColor?: string | undefined;
  /** Placement of the zero axis. */
  readonly axis: WorkbookConditionalBarAxis;
  /** Color of an interior zero axis. Defaults to black. */
  readonly axisColor?: string | undefined;
  /** Minimum bar length for a nonzero value, as a percentage. Defaults to zero. */
  readonly minLength?: number | undefined;
  /** Maximum bar length as a percentage. Defaults to 100. */
  readonly maxLength?: number | undefined;
  /** Fade the fill from its origin toward the bar tip. */
  readonly gradient: boolean;
  /** Keep the formatted cell value visible in the worksheet. */
  readonly showValue: boolean;
}

/** Drawing interval in units of one cell interior, independent of the grid or page transform. */
export interface WorkbookConditionalBarDrawing {
  /** Left edge of the rendered fill interval, from zero to one. */
  readonly left: number;
  /** Right edge of the rendered fill interval, from zero to one. */
  readonly right: number;
  /** Edge from which a gradient starts. */
  readonly reversed: boolean;
  /** Opaque bar color. */
  readonly color: string;
  /** Zero line at an interior coordinate if enabled. */
  readonly axis?: number | undefined;
  /** Opaque axis color. */
  readonly axisColor: string;
  /** Fade from the origin toward the bar tip. */
  readonly gradient: boolean;
  /** Whether to paint the ordinary cell value. */
  readonly showValue: boolean;
}

/** Value-dependent tests evaluated against the rule's current worksheet regions. */
export type WorkbookConditionalPredicate =
  | { readonly kind: "duplicate" | "unique" }
  | { readonly kind: "number"; readonly operator: WorkbookConditionalOperator; readonly first: number; readonly second?: number | undefined }
  | { readonly kind: "rank"; readonly bottom: boolean; readonly percent: boolean; readonly count: number }
  | { readonly kind: "average"; readonly below: boolean; readonly inclusive: boolean }
  | { readonly kind: "formula"; readonly formula: string }
  | WorkbookConditionalText
  | WorkbookConditionalDataBar
  | WorkbookConditionalColorScale
  | WorkbookConditionalIconSet;

/** Incremental formatting applied on top of the authored cell style. */
export interface WorkbookConditionalStyle {
  /** Solid background color. */
  readonly background?: string | undefined;
  /** Font foreground color. */
  readonly color?: string | undefined;
  /** Explicit font weight override. */
  readonly bold?: boolean | undefined;
  /** Explicit italic override. */
  readonly italic?: boolean | undefined;
  /** Explicit single-underline override. */
  readonly underline?: boolean | undefined;
  /** Explicit strikethrough override. */
  readonly strike?: boolean | undefined;
}

/** A worksheet rule in the workbook's ordered list of conditional formats. */
export interface WorkbookConditionalFormat {
  /** Stable rule identity within the worksheet. */
  readonly id: string;
  /** Non-overlapping regions in the owning worksheet. */
  readonly ranges: readonly WorkbookRange[];
  /** Condition evaluated on current worksheet values. */
  readonly predicate: WorkbookConditionalPredicate;
  /** Only the style attributes overridden when the condition matches. */
  readonly style: WorkbookConditionalStyle;
  /** Whether all lower-priority rules are ignored at a cell matched by this rule. */
  readonly stopIfTrue: boolean;
}

/** An edit to the worksheet's ordered list of rules. */
export type WorkbookConditionalFormatAction =
  | { readonly kind: "set"; readonly rule: WorkbookConditionalFormat; readonly position?: number | undefined }
  | { readonly kind: "remove"; readonly id: string };

/** Reversible rule list change for a single worksheet. */
export interface WorkbookConditionalFormatChange {
  /** Stable worksheet identity. */
  readonly sheetId: string;
  /** Rules ordered by precedence before the transaction. */
  readonly before: readonly WorkbookConditionalFormat[];
  /** Rules ordered by precedence after the transaction. */
  readonly after: readonly WorkbookConditionalFormat[];
}

/** Source coordinates and precedence shared by read-only conditional rules. */
interface WorkbookConditionalPreviewArea {
  /** Stable source identity within the worksheet. */
  readonly id: string;
  /** Source regions, with the author's formula anchor in the first region. */
  readonly ranges: readonly WorkbookRange[];
  /** Whether a match suppresses lower-priority rules at its cell. */
  readonly stopIfTrue: boolean;
}

/** Read-only source rule evaluated with the workbook's formula engine. */
export interface WorkbookConditionalFormulaPreview extends WorkbookConditionalPreviewArea {
  /** Formula-predicate preview. */
  readonly kind: "formula";
  /** Predicate at the first region's top-left cell, with a leading equals sign. */
  readonly formula: string;
  /** Style properties contributed only at matching cells. */
  readonly style: WorkbookCellAppearance;
  /** Differential edges explicitly cleared by this rule. */
  readonly clearBorders?: readonly WorkbookBorderSide[] | undefined;
}

/** Read-only source data bar with constant numeric endpoints. */
export interface WorkbookConditionalBarPreview extends WorkbookConditionalPreviewArea {
  /** Fixed-threshold data bar. */
  readonly kind: "dataBar";
  /** Value represented by an empty bar. */
  readonly minimum: number;
  /** Value represented by a full bar. */
  readonly maximum: number;
  /** Bar color for positive values. */
  readonly color: string;
  /** Whether the source uses a gradient fill. */
  readonly gradient: boolean;
  /** Whether the formatted cell value appears over the bar. */
  readonly showValue: boolean;
}

/** Recognized rules in a source sheet whose full condition list cannot be written back. */
export type WorkbookConditionalPreviewRule = { readonly kind: "format"; readonly format: WorkbookConditionalFormat }
  | WorkbookConditionalFormulaPreview | WorkbookConditionalBarPreview;

/** True formula results at offsets from the first row-major region's top left. */
export type WorkbookConditionalPreviewMatches = Readonly<Record<number, Readonly<Record<number, true>>>>;

/** Resolved conditional overrides for the two data-color channels. */
export interface WorkbookConditionalColors {
  /** Background contributed by a matching conditional rule. */
  readonly fill?: string | undefined;
  /** Font foreground contributed by a matching conditional rule. */
  readonly font?: string | undefined;
}

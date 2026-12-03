import type { WorkbookAddress, WorkbookCellResult, WorkbookRange } from "../model/types";
import type { WorkbookConditionalFormat, WorkbookConditionalIconIdentity, WorkbookConditionalPreviewMatches } from "../presentation/conditional/types";
import type { WorkbookAppearance, WorkbookCellFormat } from "../presentation/types";
import type { WorkbookAdvancedFilter, WorkbookAdvancedFilterOptions } from "./filter/advanced/types";

/** Rule and cell authority for one worksheet at a single comparison checkpoint. */
export interface WorkbookDataColorSource {
  /** Worksheet that owns the rule coordinates. */
  readonly sheetId: string;
  /** Source worksheet formats in the same coordinates. */
  readonly appearance?: WorkbookAppearance | undefined;
  /** Authored conditional formats in descending priority. */
  readonly rules: readonly WorkbookConditionalFormat[];
  /** @param address - Logical cell. @returns Typed result at this checkpoint. */
  result(address: WorkbookAddress): WorkbookCellResult;
  /** @param address - Logical cell. @returns Its authored format overlay. */
  format(address: WorkbookAddress): WorkbookCellFormat | null;
  /** @param rule - Formula and footprint. @returns Matches once the same definition has been calculated. */
  formulaMatches(rule: WorkbookConditionalFormat): WorkbookConditionalPreviewMatches | undefined;
  /** @param rule - Numeric visual rule. @param formula - Authored threshold.
   * @returns The resolved threshold or null for a resolved nonnumeric value. */
  formulaThreshold?(rule: WorkbookConditionalFormat, formula: string): number | null | undefined;
}

/** One sorting priority based on the computed or literal value. */
export interface WorkbookValueSortKey {
  /** Excel column letters within the sorted rectangle. */
  readonly column: string;
  /** Ascending or descending comparison. */
  readonly direction: "asc" | "desc";
  /** Values to place before unlisted records, in their authored order. */
  readonly customList?: readonly string[] | undefined;
}

/** One sorting priority based on the assigned cell format. */
export interface WorkbookColorSortKey {
  /** Excel column letters within the sorted rectangle. */
  readonly column: string;
  /** Color channel to compare. */
  readonly source: WorkbookFilterColorSource;
  /** Opaque sRGB color, or null for no fill. */
  readonly color: string | null;
  /** Whether matching rows precede or follow nonmatching rows. */
  readonly position: "first" | "last";
}

/** One sorting priority based on the effective conditional icon. */
export interface WorkbookIconSortKey {
  /** Excel column letters within the sorted rectangle. */
  readonly column: string;
  /** Glyph to prioritize, or null for records displaying no icon. */
  readonly icon: WorkbookConditionalIconIdentity | null;
  /** Whether matching records precede or follow nonmatching records. */
  readonly position: "first" | "last";
}

/** One sorting priority in range column coordinates. */
export type WorkbookSortKey = WorkbookValueSortKey | WorkbookColorSortKey | WorkbookIconSortKey;

/** A color present in a sortable part of a column. */
export interface WorkbookSortColorChoice {
  /** Opaque sRGB color in normalized form, or null for no fill. */
  readonly color: WorkbookColorSortKey["color"];
  /** Number of visible data rows with that color. */
  readonly count: number;
}

/** Chinese collation choices represented in native sort state. */
export type WorkbookSortMethod = "pinYin" | "stroke";

/** User-authored settings for moving cell segments in rows. */
export interface WorkbookSortOptions {
  /** Legacy row-sort commands omit the movement axis. */
  readonly axis?: undefined;
  /** Ordered keys, highest priority first. */
  readonly keys: readonly WorkbookSortKey[];
  /** Skip the first row of the selection. */
  readonly header: boolean;
  /** Include text case in the comparison. */
  readonly caseSensitive?: boolean | undefined;
  /** Chinese text collation. An omitted method uses pinyin. */
  readonly sortMethod?: WorkbookSortMethod | undefined;
}

/** One horizontal comparison, identified by its physical worksheet row. */
export type WorkbookColumnSortKey = {
  /** One-based worksheet row, within the target range. */
  readonly row: number;
} & (Omit<WorkbookValueSortKey, "column"> | Omit<WorkbookColorSortKey, "column"> | Omit<WorkbookIconSortKey, "column">);

/** Sorts selected column records without moving any column dimensions. */
export interface WorkbookColumnSortOptions {
  /** The axis being permuted. */
  readonly axis: "column";
  /** Ordered keys, highest priority first. */
  readonly keys: readonly WorkbookColumnSortKey[];
  /** Include text case in the comparison. */
  readonly caseSensitive?: boolean | undefined;
  /** Chinese text collation. An omitted method uses pinyin. */
  readonly sortMethod?: WorkbookSortMethod | undefined;
}

/** Operation supported by the native worksheet custom filter. */
export type WorkbookFilterOperator = "eq" | "ne" | "gt" | "gte" | "lt" | "lte";

/** One native-serializable numeric comparison or text pattern. */
export interface WorkbookFilterCondition {
  /** Comparison, with spreadsheet wildcards in text equality. */
  readonly operator: WorkbookFilterOperator;
  /** Saved operand, also used as the numeric literal for numeric comparisons. */
  readonly value: string;
}

/** A numerical cutoff chosen from the unfiltered data column. */
export interface WorkbookRankFilterRule {
  /** Native Top/Bottom filter. */
  readonly kind: "rank";
  /** Keep values at or above, or at or below, the calculated cutoff. */
  readonly order: "top" | "bottom";
  /** Select a number of items or a percentage of the numeric values. */
  readonly unit: "items" | "percent";
  /** Positive item count or percentage. */
  readonly count: number;
}

/** Source of a color on the whole cell. */
export type WorkbookFilterColorSource = "fill" | "font";

/** A direct color present in a filter column. */
export interface WorkbookFilterColorChoice {
  /** Opaque sRGB color in normalized form, or null for no fill. */
  readonly color: string | null;
  /** Number of data rows with this color. */
  readonly count: number;
}

/** Keep a row when its cell paint matches any chosen color from a single layer. */
export type WorkbookColorFilterRule = {
  readonly kind: "color";
  readonly source: WorkbookFilterColorSource;
} & (
  | { readonly color: string | null; readonly colors?: never }
  | { readonly colors: readonly (string | null)[]; readonly color?: never }
);

/** A displayed conditional icon in a filter or sortable lane. */
export interface WorkbookIconChoice {
  /** Glyph sampled in the data or null for no icon. */
  readonly icon: WorkbookConditionalIconIdentity | null;
  /** Number of sampled records with the same icon. */
  readonly count: number;
}

/** Keep a row when its cell displays any chosen icon. */
export interface WorkbookIconFilterRule {
  /** Use the visible conditional formatting glyph. */
  readonly kind: "icon";
  /** Included glyphs, with null denoting a record without a glyph. */
  readonly icons: readonly (WorkbookConditionalIconIdentity | null)[];
}

/** Relative day, week, month, quarter and year periods offered in worksheet filters. */
export const workbookRelativeDatePresets = [
  "yesterday", "today", "tomorrow", "lastWeek", "thisWeek", "nextWeek",
  "lastMonth", "thisMonth", "nextMonth", "lastQuarter", "thisQuarter", "nextQuarter",
  "lastYear", "thisYear", "nextYear"
] as const;

/** One named period relative to the date of application. */
export type WorkbookRelativeDatePreset = typeof workbookRelativeDatePresets[number];

/** Date criterion whose calendar bounds are resolved when the filter is applied. */
export interface WorkbookRelativeDateFilterRule {
  /** Filter using a relative calendar preset. */
  readonly kind: "relativeDate";
  /** Period to resolve in the workbook's date system. */
  readonly preset: WorkbookRelativeDatePreset;
}

/** Last applied range of spreadsheet day serials. */
export interface WorkbookDateFilterWindow {
  /** Inclusive midnight at the start of the period. */
  readonly start: number;
  /** Exclusive midnight after the period. */
  readonly end: number;
}

/** Native values, calendar periods, comparisons, colors or ranking for one worksheet column. */
export type WorkbookFilterRule =
  | { readonly kind: "values"; readonly values: readonly string[]; readonly blanks: boolean; readonly dates?: readonly string[] | undefined }
  | WorkbookColorFilterRule
  | WorkbookIconFilterRule
  | { readonly kind: "custom"; readonly join: "all" | "any"; readonly conditions: readonly WorkbookFilterCondition[] }
  | WorkbookRankFilterRule
  | WorkbookRelativeDateFilterRule;

/** A filter column in absolute worksheet coordinates. */
export interface WorkbookFilterColumn {
  /** Zero-based worksheet column. */
  readonly column: number;
  /** Included values or typed comparison pattern. */
  readonly rule: WorkbookFilterRule;
  /** Last applied rank cutoff. Omission leaves an empty or uncalculated rank. */
  readonly cutoff?: number | undefined;
  /** Last applied date bounds. Omission leaves a saved preset without its previous interval. */
  readonly dateWindow?: WorkbookDateFilterWindow | undefined;
}

/** One worksheet or native table AutoFilter with its last applied visibility. */
export interface WorkbookAutoFilter {
  /** Eligible rectangle with its header at the first row. */
  readonly range: WorkbookRange;
  /** Whether a worksheet filter expands when the authored data grows below it. */
  readonly followUsedRows?: boolean | undefined;
  /** Advanced criteria range and duplicate handling, independent of column-menu criteria. */
  readonly advanced?: WorkbookAdvancedFilter | undefined;
  /** Filters from different columns must all match. */
  readonly columns: readonly WorkbookFilterColumn[];
  /** Sorted, detached mask from the last application, separate from manual hiding. */
  readonly hiddenRows: readonly number[];
}

/** Row visibility given an owner filter or the combined sorted row mask of the selected worksheet. */
export type WorkbookFilterVisibility = WorkbookAutoFilter | readonly number[] | null;

/** Edits to a worksheet or native table filter. */
export type WorkbookFilterAction =
  | { readonly kind: "set"; readonly columns: readonly { readonly column: string; readonly rule: WorkbookFilterRule }[] }
  | { readonly kind: "advanced"; readonly options: WorkbookAdvancedFilterOptions }
  | { readonly kind: "follow"; readonly followUsedRows: boolean }
  | { readonly kind: "clear" | "remove" | "reapply" };

/** Reversible change of a worksheet's range, criteria or last applied mask. */
export interface WorkbookFilterChange {
  /** Affected worksheet identity. */
  readonly sheetId: string;
  /** Filter before publication, or null if disabled. */
  readonly before: WorkbookAutoFilter | null;
  /** Filter after publication, or null when removed. */
  readonly after: WorkbookAutoFilter | null;
}

/** Small visibility summary suitable for a preview or directory read. */
export interface WorkbookFilterSummary {
  /** Saved filter rectangle including its header. */
  readonly range: WorkbookRange;
  /** Whether more authored worksheet rows can extend the saved range. */
  readonly followUsedRows?: boolean | undefined;
  /** Saved in-place advanced criteria, if used. */
  readonly advanced?: WorkbookAdvancedFilter | undefined;
  /** Number of columns with active criteria. */
  readonly filteredColumns: number;
  /** Number of rows hidden by this filter application. */
  readonly hiddenRows: number;
}

/** Previous and proposed visibility summary for an affected sheet. */
export interface WorkbookFilterEffect {
  /** Worksheet whose filter changed. */
  readonly sheetId: string;
  /** Filter before the edit. */
  readonly before: WorkbookFilterSummary | null;
  /** Filter after the edit. */
  readonly after: WorkbookFilterSummary | null;
}

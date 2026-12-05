import type { WorkbookPivotCollapsedItems, WorkbookPivotExpansion, WorkbookPivotExpansionPoint } from "./hierarchy/types";
import type { WorkbookPivotFieldChange, WorkbookPivotFieldSettings } from "./field-settings/types";
import type { WorkbookPivotDisplay } from "./display/types";
import type { WorkbookPivotCalculatedField } from "./calculated/types";
import type { WorkbookErrorCell, WorkbookRange, WorkbookValue } from "../../model/types";
import type { WorkbookPivotDateGroup, WorkbookPivotResolvedDateField } from "./calendar/types";
import type { WorkbookPivotMemberGrouping, WorkbookPivotResolvedMemberField } from "./members/types";
import type { WorkbookPivotNumberGroup, WorkbookPivotResolvedNumberField } from "./number/types";
import type { WorkbookPivotReportPresentation } from "./report/types";

/** A source record value, with a distinct empty-cell value. */
export type WorkbookPivotValue = WorkbookValue | null;

/** Native summaries that consume the original records. */
export type WorkbookPivotAggregate = "sum" | "count" | "countNumbers" | "average" | "min" | "max"
  | "product" | "stdev" | "stdevp" | "variance" | "variancep";

/** Automatic uses the current measure's aggregation. An explicit function applies to the subtotal. */
export type WorkbookPivotSubtotalAggregate = "automatic" | WorkbookPivotAggregate;

/** Subtotal setting for a grouping field. */
export interface WorkbookPivotSubtotal {
  /** Zero-based source field on the row or column axis. */
  readonly field: number;
  /** One subtotal function for the field. */
  readonly aggregate: WorkbookPivotSubtotalAggregate;
}

/** Field member order retained from a native workbook. */
export interface WorkbookPivotFieldItemOrder {
  /** Zero-based source field on the row or column axis. */
  readonly field: number;
  /** Explicitly ordered members. Other members follow in source order. */
  readonly items: readonly WorkbookPivotValue[];
}

/** A stored report value, including errors introduced by display calculations. */
export type WorkbookPivotResultValue = WorkbookPivotValue | WorkbookErrorCell;

/** One measure in the values area. */
export interface WorkbookPivotMeasure {
  /** Source offset, or the source width plus a calculated field's offset. */
  readonly field: number;
  /** Summary applied at each coordinate and to its totals. */
  readonly aggregate: WorkbookPivotAggregate;
  /** Optional custom display caption distinct from the source field name. */
  readonly caption?: string | undefined;
  /** Relative calculation applied to the summary after aggregation. */
  readonly display?: WorkbookPivotDisplay | undefined;
}

/** One report filter rather than a restriction on the source worksheet. */
export interface WorkbookPivotFilter {
  /** Zero-based source field. */
  readonly field: number;
  /** Selected cache value. Omission includes all records and null selects blank. */
  readonly equals?: WorkbookPivotValue | undefined;
}

/** Placement of the synthetic axis shared by the value measures. */
export interface WorkbookPivotValuesAxis {
  /** Worksheet axis owning the measure labels. */
  readonly axis: "row" | "column";
  /** Number of ordinary fields before the measure labels, in the current layout's field space. */
  readonly position: number;
}

/** Report layout for the row labels and subtotal position. */
export type WorkbookPivotReportForm = "tabular" | "outline" | "compact";

/** Display settings independent of field placement and aggregation. */
export interface WorkbookPivotReportLayout {
  /** Arrangement of the row hierarchy and its subtotal rows. */
  readonly form: WorkbookPivotReportForm;
  /** Fill repeated item captions wherever the form has a separate label position. */
  readonly repeatLabels: boolean;
}

/** Ordered field placements in a worksheet PivotTable. */
export interface WorkbookPivotLayout {
  /** Source indexes on the row axis, outermost first. */
  readonly rowFields: readonly number[];
  /** Source indexes on the column axis, outermost first. */
  readonly columnFields: readonly number[];
  /** Measure order on the values axis. */
  readonly values: readonly WorkbookPivotMeasure[];
  /** Formula definitions appended after the original source fields. */
  readonly calculatedFields?: readonly WorkbookPivotCalculatedField[] | undefined;
  /** Placement preference. Omission puts measure labels after the column fields. */
  readonly valuesAxis?: WorkbookPivotValuesAxis | undefined;
  /** Retain a leading Values caption row when multiple measures are the only column field. */
  readonly valuesHeaderRow?: boolean | undefined;
  /** Explicit report form. Older reports without the setting keep their original label behavior. */
  readonly reportLayout?: WorkbookPivotReportLayout | undefined;
  /** Blank rows and typed replacements for displayed empty or error values. */
  readonly reportPresentation?: WorkbookPivotReportPresentation | undefined;
  /** Report filters above the table in display order. */
  readonly filters: readonly WorkbookPivotFilter[];
  /** Enabled field subtotals. A field without a setting has no subtotal. */
  readonly subtotals?: readonly WorkbookPivotSubtotal[] | undefined;
  /** Field filters and sorting. Measured rules are applied in their saved order. */
  readonly fieldSettings?: readonly WorkbookPivotFieldSettings[] | undefined;
  /** Native item ordering independent of the cached source records. */
  readonly fieldItemOrder?: readonly WorkbookPivotFieldItemOrder[] | undefined;
  /** Calendar and clock levels applied to source fields on the row or column axis. */
  readonly dateGroups?: readonly WorkbookPivotDateGroup[] | undefined;
  /** Numeric intervals applied to ordinary source fields on the row or column axis. */
  readonly numberGroups?: readonly WorkbookPivotNumberGroup[] | undefined;
  /** Named member sets applied to source fields on the row or column axis. */
  readonly memberGroups?: readonly WorkbookPivotMemberGrouping[] | undefined;
  /** Whether to show a grand total row when row fields are present. Defaults to true. */
  readonly totalRow?: boolean | undefined;
  /** Whether to show grand total columns when column fields are present. Defaults to true. */
  readonly totalColumn?: boolean | undefined;
  /** Whether a value cell can produce a worksheet of its cached source records. Defaults to true. */
  readonly showDetails?: boolean | undefined;
  /** Whether to display the expansion controls on group labels. Defaults to true. */
  readonly showExpandCollapse?: boolean | undefined;
  /** Collapsed cache items by dimension, independent of the native field order. */
  readonly collapsedItems?: readonly WorkbookPivotCollapsedItems[] | undefined;
}

/** Last successfully read source data, shared with the native file cache. */
export interface WorkbookPivotCache {
  /** Unique captions in source column order. */
  readonly fields: readonly string[];
  /** Typed data in source row order. The source header is excluded. */
  readonly records: readonly (readonly WorkbookPivotValue[])[];
  /** Source fields whose non-header cells are all valid dates or date-times. */
  readonly dateFields?: readonly number[] | undefined;
  /** Source fields whose non-header cells are all clock times within one day. */
  readonly timeFields?: readonly number[] | undefined;
  /** Effective epoch of the saved date serials. */
  readonly dateSystem?: "1900" | "1904" | undefined;
}

/** Authored configuration independent of output coordinates. */
export interface WorkbookPivotOptions extends WorkbookPivotLayout {
  /** Stable session identity. */
  readonly id: string;
  /** Unique native table name in the workbook. */
  readonly name: string;
  /** Workbook rectangle including the header row. */
  readonly source: WorkbookRange;
}

/** Published native table and the cells it owns at this revision. */
export interface WorkbookPivotTable extends WorkbookPivotOptions {
  /** Range from the first report filter or header through the bottom-right result. */
  readonly output: WorkbookRange;
  /** Source values from the last refresh. */
  readonly cache: WorkbookPivotCache;
  /** Filter groups whose metadata is carried by this report. */
  readonly slicers?: readonly import("./slicer/types").WorkbookPivotSlicer[] | undefined;
}

/** Bounded directory view without raw source records. */
export interface WorkbookPivotSummary extends WorkbookPivotOptions {
  /** Current output geometry. */
  readonly output: WorkbookRange;
  /** Fields available in the committed layout. */
  readonly fields: readonly string[];
  /** Source columns with a completely typed date field. */
  readonly dateFields?: readonly number[] | undefined;
  /** Complete clock-time fields eligible for grouping by hour, minute or second. */
  readonly timeFields?: readonly number[] | undefined;
  /** Complete ordinary number fields eligible for interval grouping. */
  readonly numberFields?: readonly number[] | undefined;
  /** Count of records captured by the last refresh. */
  readonly records: number;
  /** Filter groups owned by this report and their worksheet views. */
  readonly slicers?: WorkbookPivotTable["slicers"];
}

/** One row or column group used in both the sheet and the XLSX layout. */
export interface WorkbookPivotGroup {
  /** Typed items from each field on this axis. */
  readonly items: readonly WorkbookPivotValue[];
  /** True for the grand total entry. */
  readonly total: boolean;
  /** Subtotal of the last field in this prefix, when present. */
  readonly subtotal?: WorkbookPivotSubtotalAggregate | undefined;
  /** Parent heading with no displayed subtotal. */
  readonly heading?: true | undefined;
  /** Group-end separator with a native axis prefix and no worksheet values. */
  readonly blank?: true | undefined;
  /** A grouping prefix that summarizes its hidden descendants. */
  readonly collapsed?: true | undefined;
}

/** One materialized slot in a planned worksheet axis. */
export interface WorkbookPivotAxisEntry {
  /** Original grouping intersection used to compute this slot. */
  readonly group: WorkbookPivotGroup;
  /** Value index when a synthetic measure field occupies this axis. */
  readonly measure?: number | undefined;
}

/** Fully planned worksheet output and the axis data needed for native file serialization. */
export interface WorkbookPivotPlan {
  /** Entire rectangle owned by the table. */
  readonly output: WorkbookRange;
  /** Native table location, excluding the report filters above it. */
  readonly tableRange: WorkbookRange;
  /** Number of table header rows above the first result row. */
  readonly headerRows: number;
  /** Number of label columns preceding the first numeric result. */
  readonly labelColumns: number;
  /** Shared compact label column, with indentation levels in row entry order. */
  readonly compactLabels?: { readonly column: number; readonly indents: readonly number[] } | undefined;
  /** Ordered groups on the row axis, including a default group when there are no row fields. */
  readonly rowGroups: readonly WorkbookPivotGroup[];
  /** Ordered grouping tuples on the column axis. */
  readonly columnGroups: readonly WorkbookPivotGroup[];
  /** Row slots in the displayed order with measure labels projected into place. */
  readonly rowEntries: readonly WorkbookPivotAxisEntry[];
  /** Column slots in the displayed order with measure labels projected into place. */
  readonly columnEntries: readonly WorkbookPivotAxisEntry[];
  /** Display captions in measure order. */
  readonly captions: readonly string[];
  /** Label coordinates for expansion controls and contextual actions. */
  readonly expansionPoints: readonly WorkbookPivotExpansionPoint[];
  /** Layout with native field indexes after expanding grouping levels. */
  readonly layout: WorkbookPivotLayout;
  /** Effective native row fields configured to add separators. */
  readonly blankRowFields: readonly number[];
  /** Date fields shared between the axis and native cache. */
  readonly dateFields: readonly WorkbookPivotResolvedDateField[];
  /** Number fields shared between the axis and native cache. */
  readonly numberFields: readonly WorkbookPivotResolvedNumberField[];
  /** Discrete group fields and their native shared-item mappings. */
  readonly memberFields: readonly WorkbookPivotResolvedMemberField[];
  /** Rectangular worksheet values indexed from the output start. */
  readonly cells: readonly (readonly WorkbookPivotResultValue[])[];
}

/** Transaction action interpreted against the exact draft and addressed output worksheet. */
export type WorkbookPivotAction =
  | { readonly kind: "put"; readonly options: WorkbookPivotOptions; readonly newSheet?: { readonly name: string; readonly id?: string | undefined } | undefined }
  | { readonly kind: "refresh" | "remove"; readonly id: string }
  | { readonly kind: "expand"; readonly id: string; readonly expansion: WorkbookPivotExpansion }
  | { readonly kind: "fieldSettings"; readonly id: string; readonly change: WorkbookPivotFieldChange }
  | { readonly kind: "putSlicer"; readonly id: string; readonly slicerId: string; readonly field: number;
    readonly reports?: readonly string[] | undefined; readonly caption?: string | null | undefined;
    readonly view: import("./slicer/types").WorkbookPivotSlicerView }
  | { readonly kind: "removeSlicer"; readonly id: string; readonly slicerId: string; readonly viewId: string };

/** Exact journal patch for a native pivot and its cache. The corresponding cell patch holds its results. */
export interface WorkbookPivotChange {
  /** Stable identity. */
  readonly id: string;
  /** Previous table, or null for insertion. */
  readonly before: WorkbookPivotTable | null;
  /** Next table, or null for removal. */
  readonly after: WorkbookPivotTable | null;
}

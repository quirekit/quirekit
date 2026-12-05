import type { WorkbookAddress, WorkbookCell, WorkbookCellResult, WorkbookRange, WorkbookValue } from "../../model/types";
import type { WorkbookCellFormat } from "../../presentation/types";
import type { WorkbookRowOrder } from "../../structure/types";
import type { WorkbookPatternFillOptions, WorkbookPatternFillPreview } from "./pattern-fill/types";

/** Comparison rules for finding repeated records. */
export interface WorkbookRowComparisonOptions {
  /** Distinct worksheet column letters forming one key per row. */
  readonly columns: readonly string[];
  /** Skip the first row when it contains headings. */
  readonly header?: boolean | undefined;
  /** Compare exact letter case rather than folding it. */
  readonly caseSensitive?: boolean | undefined;
  /** Include manually hidden and filtered rows in the operation. */
  readonly includeHidden?: boolean | undefined;
}

/** Comparison and retention rules for removing duplicate rows. */
export interface WorkbookDeduplicationOptions extends WorkbookRowComparisonOptions {
  /** Retain the first matching occurrence by default. */
  readonly keep?: "first" | "last" | undefined;
}

/** Explicit numeric spelling for text conversion. */
export interface WorkbookNumberTextOptions {
  /** Character separating integral and fractional digits, defaulting to dot. */
  readonly decimal?: "dot" | "comma" | undefined;
  /** Character separating groups of three digits, defaulting to none. */
  readonly grouping?: "none" | "space" | "dot" | "comma" | undefined;
  /** Convert input with a padded integer component. */
  readonly convertLeadingZeros?: boolean | undefined;
}

/** One cell's field extraction rule. */
export type WorkbookTextSplitMode =
  | { readonly type: "auto" }
  | { readonly type: "labels"; readonly labels: readonly string[] }
  | WorkbookExtractedTextSplit
  | { readonly type: "delimited"; readonly delimiters: readonly string[]; readonly quote?: "double" | "single" | "none" | undefined;
    readonly collapse?: boolean | undefined }
  | { readonly type: "fixed"; readonly cuts: readonly number[] };

/** Ordered fields taken directly from literal text in individual source rows. */
export interface WorkbookExtractedTextSplit {
  /** Identifies the row-by-row extraction rule. */
  readonly type: "extract";
  /** Names shown over the columns in the review, in output order. */
  readonly fields: readonly string[];
  /** Original worksheet rows paired with the chosen source fragments. */
  readonly records: readonly WorkbookExtractedTextRow[];
}

/** Proposed fields from a single worksheet row. */
export interface WorkbookExtractedTextRow {
  /** One-based row number in the source worksheet. */
  readonly row: number;
  /** Exact substrings in field order, with null for missing or uncertain values. */
  readonly values: readonly (string | null)[];
}

/** Typed interpretation for an extracted source field. */
export type WorkbookSplitColumnType = "auto" | "text" | "number" | "dateYmd" | "dateMdy" | "dateDmy" | "skip";

/** User-selected interpretation of a field before skipped columns are removed. */
export interface WorkbookSplitColumn {
  /** Zero-based source field index. */
  readonly column: number;
  /** Interpretation of this field. */
  readonly type: WorkbookSplitColumnType;
}

/** Portable settings for the text-to-columns operation. */
export interface WorkbookTextSplitOptions {
  /** Extraction rules for one literal text cell. */
  readonly mode: WorkbookTextSplitMode;
  /** Otherwise treat fields as ordinary data without executing formula-like text. */
  readonly columns?: readonly WorkbookSplitColumn[] | undefined;
  /** Explicit numeric spelling for number fields. */
  readonly numbers?: WorkbookNumberTextOptions | undefined;
  /** Destination beside or independent of the source. Omission starts in the first selected cell. */
  readonly destination?: {
    /** Worksheet containing the output. */
    readonly sheetId?: string | undefined;
    /** First cell of the output rectangle. */
    readonly cell: string;
    /** Maximum number of output columns accepted at this destination. */
    readonly maxColumns?: number | undefined;
  } | undefined;
  /** Allow this edit to replace existing inputs outside the source. */
  readonly overwrite?: boolean | undefined;
}

/** Static fill operations for existing mobile and citizen ID data. */
export type WorkbookNumberAuditKind = "highlightInvalidMobileNumbers" | "highlightInvalidCitizenIds";

/** One adjacent column derived from a valid citizen ID. */
export type WorkbookCitizenIdExtractionOptions =
  | { readonly field: "age"; readonly asOf: string }
  | { readonly field: "birthDate" | "sex" | "division" };

/** Operations available to workbench, spreadsheet tools and command previews. */
export type WorkbookDataCleanupAction =
  | { readonly kind: "deduplicateRows"; readonly options: WorkbookDeduplicationOptions }
  | { readonly kind: "highlightDuplicateRows"; readonly options: WorkbookRowComparisonOptions }
  | { readonly kind: "splitTextToColumns"; readonly options: WorkbookTextSplitOptions }
  | { readonly kind: "convertTextToNumbers"; readonly options: WorkbookNumberTextOptions }
  | { readonly kind: "fillFromExamples"; readonly options: WorkbookPatternFillOptions }
  | { readonly kind: "removeCellSpaces"; readonly options: object }
  | { readonly kind: "convertFormulasToValues"; readonly options: object }
  | { readonly kind: WorkbookNumberAuditKind; readonly options: object }
  | { readonly kind: "extractCitizenIdInfo"; readonly options: WorkbookCitizenIdExtractionOptions };

/** Common scope of the preview and its final edit. */
interface WorkbookCleanupScope {
  /** Original input region. */
  readonly source: WorkbookRange;
  /** Computed destination rectangle, including untouched positions needed for alignment. */
  readonly output: WorkbookRange;
}

/** Result of scanning a region using the selected comparison columns. */
export interface WorkbookDeduplicationPreview extends WorkbookCleanupScope {
  /** Identifies the resulting preview shape. */
  readonly kind: "deduplicateRows";
  /** Duplicate inputs removed from within the range. */
  readonly removedRows: number;
  /** Participating rows that will be retained. */
  readonly retainedRows: number;
  /** Hidden or all-blank rows left at their original locations. */
  readonly skippedRows: number;
  /** Bounded original positions of removed and surviving rows. */
  readonly sample: readonly { readonly row: number; readonly retainedRow: number }[];
}

/** Static row group marking produced from the compared records. */
export interface WorkbookDuplicateHighlightPreview extends WorkbookCleanupScope {
  /** Identifies the row marking operation. */
  readonly kind: "highlightDuplicateRows";
  /** Distinct comparison keys appearing at least twice. */
  readonly groupCount: number;
  /** All rows belonging to duplicate groups. */
  readonly matchedRows: number;
  /** Cells whose fill will change. */
  readonly changedCells: number;
  /** Hidden or entirely blank rows that did not participate. */
  readonly skippedRows: number;
  /** Bounded sample in source row order. */
  readonly sample: readonly WorkbookDuplicateHighlightSample[];
}

/** The proposed fill for one matching row. */
export interface WorkbookDuplicateHighlightSample {
  /** Zero-based row in the original worksheet. */
  readonly row: number;
  /** One-based group ordered by its first occurrence. */
  readonly group: number;
  /** Ordinary cell fill applied to this group. */
  readonly background: string;
}

/** Bounded result of interpreting literal text cells as fields. */
export interface WorkbookSplitPreview extends WorkbookCleanupScope {
  /** Identifies the resulting preview shape. */
  readonly kind: "splitTextToColumns";
  /** Number of source fields before applying column mapping. */
  readonly fieldCount: number;
  /** Equivalent separators accepted by the inferred delimiter rule. */
  readonly detectedDelimiters?: readonly string[] | undefined;
  /** Review names in the actual output column order. */
  readonly fieldNames?: readonly string[] | undefined;
  /** Retained field indices in output order. */
  readonly columns: readonly number[];
  /** Original text rows processed. */
  readonly splitRows: number;
  /** Blank, non-text, formula or unmatched source rows left untouched. */
  readonly skippedRows: number;
  /** Cells whose input or date formatting is planned for writing. */
  readonly changedCells: number;
  /** Count of existing destination inputs that would change outside the source. */
  readonly collisions: number;
  /** Small set of those destination addresses. */
  readonly occupied: readonly WorkbookAddress[];
  /** Bounded original coordinates and parsed output values. */
  readonly sample: readonly { readonly row: number; readonly values: readonly (WorkbookValue | null)[] }[];
}

/** Bounded result of interpreting numeric text without loss of Excel precision. */
export interface WorkbookNumberConversionPreview extends WorkbookCleanupScope {
  /** Identifies the resulting preview shape. */
  readonly kind: "convertTextToNumbers";
  /** Number of cells to write as native numeric values. */
  readonly converted: number;
  /** Padded numbers retained as text. */
  readonly identifiers: number;
  /** Numeric text that Excel cannot retain to the specified precision. */
  readonly precision: number;
  /** Authored text not matching the chosen number spelling. */
  readonly invalid: number;
  /** Bounded before and after sample. */
  readonly sample: readonly { readonly address: WorkbookAddress; readonly before: string; readonly after: number }[];
}

/** An example of a change to a selected cell. Long text is shortened for review. */
interface WorkbookCellCleanupSample {
  /** Input position in the source range. */
  readonly address: WorkbookAddress;
  /** Original text or formula. A derived array cell has no authored input. */
  readonly before: string | null;
  /** Literal output, or null when the cell becomes blank. */
  readonly after: WorkbookValue | null;
}

/** Shared review fields for in-place cell changes. */
interface WorkbookCellCleanupPreview extends WorkbookCleanupScope {
  /** Number of target cells covered by the writes. */
  readonly changedCells: number;
  /** A bounded sample in worksheet order. */
  readonly sample: readonly WorkbookCellCleanupSample[];
}

/** Preview of removing ordinary spaces from literal text. */
export interface WorkbookRemoveSpacesPreview extends WorkbookCellCleanupPreview {
  /** Identifies the selected text command. */
  readonly kind: "removeCellSpaces";
}

/** Formulas left in place because their results cannot be saved as complete values. */
export interface WorkbookFormulaValuesSkipped {
  /** Formulas or arrays with spreadsheet errors. */
  readonly errors: number;
  /** Formulas or arrays waiting for results or without a calculated value. */
  readonly unavailable: number;
  /** Arrays only partly contained in the selection. */
  readonly partialSpills: number;
  /** Formulas or arrays returning a value outside the editable cell limits. */
  readonly unsupported: number;
}

/** Preview of writing current formula results as authored values. */
export interface WorkbookFormulaValuesPreview extends WorkbookCellCleanupPreview {
  /** Identifies the selected formula command. */
  readonly kind: "convertFormulasToValues";
  /** Number of formula anchors replaced, counting each array once. */
  readonly convertedFormulas: number;
  /** Reasons for keeping other formulas and their results. */
  readonly skipped: WorkbookFormulaValuesSkipped;
}

/** Review of static number validation formatting. */
export interface WorkbookNumberAuditPreview extends WorkbookCleanupScope {
  /** Determines which source numbers are being checked. */
  readonly kind: WorkbookNumberAuditKind;
  /** All invalid values encountered, including previously marked positions. */
  readonly invalidCells: number;
  /** Number of cells requiring a new background fill. */
  readonly changedCells: number;
  /** Ordinary worksheet fill applied to the failed checks. */
  readonly background: string;
  /** A bounded sample of invalid positions in worksheet order. */
  readonly sample: readonly WorkbookAddress[];
}

/** Review of a new column containing values derived from valid citizen IDs. */
export interface WorkbookCitizenIdExtractionPreview extends WorkbookCleanupScope {
  /** Identifies the native column extraction. */
  readonly kind: "extractCitizenIdInfo";
  /** Field to extract into the new column. */
  readonly field: WorkbookCitizenIdExtractionOptions["field"];
  /** Date used to calculate complete years, when extracting age. */
  readonly asOf?: string | undefined;
  /** Failed citizen ID checks in the source rectangle. */
  readonly invalidCells: number;
  /** Rows whose birth date is later than the requested age date. */
  readonly futureBirthDates: number;
  /** Rows with address codes absent from the retained administrative division data. */
  readonly unknownDivisions: number;
  /** Nonempty outputs written into the inserted column. */
  readonly changedCells: number;
  /** A bounded sample of output cells with their display values. */
  readonly sample: readonly { readonly row: number; readonly value: string | number }[];
}

/** Read-only result of planning a cleanup within a workbook revision. */
export type WorkbookDataCleanupPreview = WorkbookDeduplicationPreview | WorkbookSplitPreview | WorkbookNumberConversionPreview
  | WorkbookPatternFillPreview | WorkbookRemoveSpacesPreview | WorkbookFormulaValuesPreview
  | WorkbookNumberAuditPreview | WorkbookCitizenIdExtractionPreview | WorkbookDuplicateHighlightPreview;

/** Projected data consumed during cleanup, independent of its editor. */
export interface WorkbookCleanupReader {
  /** Date epoch of the workbook. */
  readonly dateSystem: "1900" | "1904";
  /** @param address - Stable sheet coordinate. @returns The current authored input. */
  input(address: WorkbookAddress): WorkbookCell | null;
  /** @param address - Source position. @returns Background from the active formatting revision. */
  background?(address: WorkbookAddress): string | undefined;
  /** @param address - Key cell. @returns Its value or calculation state at this revision. */
  result(address: WorkbookAddress): WorkbookCellResult;
  /** @param address - Stable coordinate. @returns Whether the cell is occupied by an array formula result. */
  hasSpill(address: WorkbookAddress): boolean;
  /** @param address - Stable coordinate. @returns Its complete calculated array rectangle, when present. */
  spillRange?(address: WorkbookAddress): WorkbookRange | undefined;
  /** @param address - Stable coordinate. @returns Whether the cell is covered by a different merge anchor. */
  covered?(address: WorkbookAddress): boolean;
  /** @param target - Candidate write range. @returns Merged rectangles overlapping it in the current revision. */
  mergedRanges?(target: WorkbookRange): readonly WorkbookRange[];
  /** @param address - Stable coordinate. @returns Whether the position already has content or an authored link. */
  occupied?(address: WorkbookAddress): boolean;
  /** @param row - Source worksheet row. @returns Whether it is hidden. */
  hidden(row: number): boolean;
  /** @param sheetId - Destination worksheet. @returns Its name, or throws when it is unavailable. */
  sheetName(sheetId: string): string;
  /** @param target - Read or write scope. @returns Whether there is a merged rectangle intersecting it. */
  intersectsMerge(target: WorkbookRange): boolean;
}

/** Value or paired format to apply during cleanup. */
export interface WorkbookCleanupWrite {
  /** Cell within the planned destination. */
  readonly address: WorkbookAddress;
  /** Authored input, or null to clear an explicitly empty field. */
  readonly input: WorkbookCell | null;
  /** Optional accompanying format, such as a date number format. */
  readonly format?: WorkbookCellFormat | undefined;
}

/** Internal plan applied to a sparse draft once it has passed authorization. */
export interface WorkbookCleanupPlan {
  /** Public bounded preview. */
  readonly preview: WorkbookDataCleanupPreview;
  /** Actual inputs and formats to publish at destination addresses. */
  readonly writes: readonly WorkbookCleanupWrite[];
  /** Reordering needed to move retained rows and positioned styles. */
  readonly order?: WorkbookRowOrder | undefined;
  /** Remove displaced duplicate inputs in these rows after reordering. */
  readonly clearRows?: readonly number[] | undefined;
}

/** Bounded summary of one cleanup operation for receipts and review. */
export interface WorkbookDataCleanupEffect extends WorkbookCleanupScope {
  /** Operation that produced the effect. */
  readonly kind: WorkbookDataCleanupAction["kind"];
  /** Rows or cells changed by the operation. */
  readonly affected: number;
  /** Citizen ID field materialized into the new column. */
  readonly extractedField?: WorkbookCitizenIdExtractionOptions["field"] | undefined;
  /** Existing destination inputs to replace in addition to intentional in-place edits. */
  readonly collisions?: number | undefined;
  /** Output column names from a reviewed text extraction. */
  readonly fieldNames?: readonly string[] | undefined;
}

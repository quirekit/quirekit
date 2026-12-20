import type { WorkbookAppearance, WorkbookCellAppearance, WorkbookCellFormatChange, WorkbookStoredFormat } from "../presentation/types";
import type { WorkbookDefinedName } from "../formula/names/types";
import type { WorkbookExternalLink } from "../formula/external-links/types";
import type { WorkbookCalculationSettings } from "../formula/settings/types";
import type { WorkbookCachedFormulaResult, WorkbookFormulaSpill, WorkbookStoredFormulaResult } from "../formula/results/types";
import type { WorkbookAxisFormulaEdit, WorkbookAxisMoveFormulaEdit, WorkbookCellMoveFormulaEdit, WorkbookCellShiftFormulaEdit, WorkbookPositionLog, WorkbookWorksheetFormulaChange,
  WorkbookWorksheetIdentity, WorkbookWorksheetVisibility } from "../structure/types";
import type { WorkbookAutoFilter, WorkbookFilterSummary } from "../data/types";
import type { WorkbookMergeRecipe } from "../data/assembly/merge/types";
import type { WorkbookReconciliationRule } from "../data/assembly/reconciliation/types";
import type { WorkbookPivotTable } from "../data/pivot/types";
import type { WorkbookStructuredTable } from "../data/structured-table/types";
import type { WorkbookWorksheetSorts } from "../data/sort/types";
import type { WorkbookWorksheetView } from "../presentation/view/types";
import type { WorkbookChart } from "../presentation/chart/types";
import type { WorkbookValidationRule } from "../data/validation/types";
import type { WorkbookConditionalColors, WorkbookConditionalFormat, WorkbookConditionalFormatChange, WorkbookConditionalIcon, WorkbookConditionalPreviewMatches } from "../presentation/conditional/types";
import type { WorkbookFormulaFunction, WorkbookFormulaHelpLocale, WorkbookFormulaProbe, WorkbookFormulaTraceDirection } from "../formula/types";
import type { WorkbookWorksheetDimensions } from "../presentation/dimensions/types";
import type { WorkbookFloatingPicture } from "../presentation/drawing/types";
import type { WorkbookFloatingShape } from "../presentation/shape/types";
import type { WorkbookImageCell, WorkbookRasterAsset } from "../presentation/image/types";
import type { WorkbookHyperlink, WorkbookHyperlinkChange, WorkbookStoredHyperlink } from "../presentation/hyperlink/types";
import type { WorkbookCommentThread } from "../comments/types";

/** Zero-based location on a worksheet, independent of its display name. */
export interface WorkbookAddress {
  /** Stable worksheet identity. */
  readonly sheetId: string;
  /** Zero-based row. */
  readonly row: number;
  /** Zero-based column. */
  readonly column: number;
}

/** Inclusive, zero-based rectangle on a single worksheet. */
export interface WorkbookRange {
  /** Stable worksheet identity. */
  readonly sheetId: string;
  /** First row, inclusive. */
  readonly startRow: number;
  /** Last row, inclusive. */
  readonly endRow: number;
  /** First column, inclusive. */
  readonly startColumn: number;
  /** Last column, inclusive. */
  readonly endColumn: number;
}

/** Literal cell value. Blank cells use null outside this type. */
export type WorkbookValue = string | number | boolean;

/** Font properties that can vary within a literal text cell. */
export type WorkbookTextStyle = Pick<WorkbookCellAppearance, "fontFamily" | "fontSize" | "bold" | "italic" | "underline" | "strike" | "color">;

/** Partial character format. A null color clears an explicit run color. */
export type WorkbookTextStylePatch = Omit<WorkbookTextStyle, "color"> & { readonly color?: string | null | undefined };

/** Half-open character range measured in UTF-16 code units. */
export interface WorkbookTextRange {
  /** First included code unit, without splitting a surrogate pair. */
  readonly start: number;
  /** First excluded code unit. */
  readonly end: number;
}

/** Replacement of one exact substring in an authored literal cell. */
export interface WorkbookTextReplacement {
  /** First included UTF-16 code unit, in the original cell. */
  readonly start: number;
  /** Nonempty text expected at that position. */
  readonly before: string;
  /** New literal text. An empty string deletes the expected text. */
  readonly after: string;
}

/** Nonempty span of explicit font overrides in a literal string. */
export interface WorkbookTextRun extends WorkbookTextRange {
  /** Properties that override the effective cell font. */
  readonly style: WorkbookTextStyle;
}

/** Text value with optional, ordered character overrides. */
export interface WorkbookTextCell {
  /** Literal input, including text identifiers that resemble numeric values. */
  readonly kind: "value";
  /** Unformatted text used by formulas and data operations. */
  readonly value: string;
  /** Nonoverlapping style spans. Gaps inherit the whole-cell font. */
  readonly textRuns?: readonly WorkbookTextRun[] | undefined;
}

/** Authored formula and an optional result saved by its external producer. */
export interface WorkbookFormulaCell {
  /** Formula input including the leading equals sign and any producer prefix. */
  readonly kind: "formula";
  /** Original expression used for editing, references, and file exchange. */
  readonly formula: string;
  /** Last saved scalar or error for a supported external AI function. */
  readonly externalResult?: Exclude<WorkbookCachedFormulaResult, { readonly status: "unavailable" }> | undefined;
  /** Imported scalar that is valid only while the original call and all its literal inputs match. */
  readonly savedCalculation?: {
    /** The type distinguishes saved text such as "#N/A" from an actual error. */
    readonly result: Exclude<WorkbookCachedFormulaResult, { readonly status: "unavailable" }>;
    /** Comparison key for the original formula and its ordered inputs. */
    readonly source: string;
  } | undefined;
}

/** Standard SpreadsheetML error values stored as cell contents. */
export type WorkbookSpreadsheetErrorCode = "#NULL!" | "#DIV/0!" | "#VALUE!" | "#REF!" | "#NAME?" | "#NUM!" | "#N/A";

/** Native error cell, including an undefined PivotTable ratio. */
export interface WorkbookErrorCell {
  /** Store and serialize a typed error. */
  readonly kind: "error";
  /** Error shown by the worksheet calculation and display layers. */
  readonly code: WorkbookSpreadsheetErrorCode;
}

/** Authored input independent of the local calculation cache or display format. */
export type WorkbookCell = { readonly kind: "value"; readonly value: WorkbookValue; readonly textRuns?: readonly WorkbookTextRun[] | undefined }
  | WorkbookFormulaCell
  | WorkbookImageCell
  | WorkbookErrorCell;

/** Calculation projection of the current inputs. */
export type WorkbookCellResult = { readonly status: "value"; readonly value: WorkbookValue | null }
  | { readonly status: "error"; readonly code: string }
  | { readonly status: "pending" | "unavailable" };

/** A selected location with its independent authoring and calculation values. */
export interface WorkbookCellRead {
  /** Zero-based row. */
  readonly row: number;
  /** Zero-based column. */
  readonly column: number;
  /** Cell input, or null for an empty cell. */
  readonly input: WorkbookCell | null;
  /** Literal or calculated value, with freshness information for formulas. */
  readonly result: WorkbookCellResult;
  /** Whether the calculator verified that the imported formula still has its original inputs. Omitted when unchecked. */
  readonly savedInputsMatch?: boolean | undefined;
  /** Output rectangle and source position when the cell belongs to a dynamic array. */
  readonly spill?: WorkbookRange | undefined;
  /** Explicit link at this position, when present. */
  readonly hyperlink?: WorkbookHyperlink | undefined;
  /** Effective ordinary style when requested in a formatted range read. */
  readonly format?: WorkbookCellAppearance | undefined;
  /** Additional color overrides from matching conditional rules. */
  readonly conditionalColors?: WorkbookConditionalColors | undefined;
  /** Displayed icon contributed by a conditional format, when available in a formatted read. */
  readonly conditionalIcon?: WorkbookConditionalIcon | undefined;
}

/** A nonempty cell in a sparse checkpoint. */
export interface WorkbookStoredCell {
  /** Zero-based row. */
  readonly row: number;
  /** Zero-based column. */
  readonly column: number;
  /** Authored input. */
  readonly input: WorkbookCell;
}

/** Published worksheet layout and edit rules. */
export interface WorkbookWorksheetPresentation extends WorkbookWorksheetIdentity {
  /** Sparse explicit hyperlinks, including imported links on empty cells. */
  readonly hyperlinks?: readonly WorkbookStoredHyperlink[] | undefined;
  /** Sparse explicit format overrides, including cells without inputs. */
  readonly formats?: readonly WorkbookStoredFormat[] | undefined;
  /** Worksheet filter criteria and the latest applied visibility. */
  readonly autoFilter?: WorkbookAutoFilter | undefined;
  /** Saved sort criteria, independent of the current order of the records. */
  readonly sorts?: WorkbookWorksheetSorts | undefined;
  /** Saved settings for the normal worksheet view. */
  readonly view?: WorkbookWorksheetView | undefined;
  /** Explicit size and visibility overrides in worksheet coordinates. */
  readonly dimensions?: WorkbookWorksheetDimensions | undefined;
  /** Disjoint merged rectangles in this checkpoint's coordinates. */
  readonly merges?: readonly WorkbookRange[] | undefined;
  /** Native data validation on disjoint rectangular regions. */
  readonly validations?: readonly WorkbookValidationRule[] | undefined;
  /** Sparse worksheet areas displaying in-cell checkbox controls. */
  readonly checkboxes?: readonly WorkbookRange[] | undefined;
  /** Native conditional styles ordered by precedence, when authored or imported. */
  readonly conditionalFormats?: readonly WorkbookConditionalFormat[] | undefined;
}

/** Worksheet checkpoint in workbook order. */
export interface WorkbookSheet extends WorkbookWorksheetPresentation {
  /** Sparse inputs in this sheet. */
  readonly cells: readonly WorkbookStoredCell[];
}

/** Serializable checkpoint with authored inputs and optional retained formula results. */
export interface WorkbookSnapshot extends WorkbookPositionLog {
  /** Data format version. */
  readonly version: 1;
  /** Last committed content revision. */
  readonly revision: number;
  /** Stable identity of the source workbook. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Date serial system. Omission uses Excel 1900. */
  readonly dateSystem?: "1900" | "1904" | undefined;
  /** Workbook-level calculation options. Omission uses the standard defaults. */
  readonly calculationSettings?: WorkbookCalculationSettings | undefined;
  /** Complete scalar results retained from a calculation or in manual mode. */
  readonly formulaResults?: readonly WorkbookStoredFormulaResult[] | undefined;
  /** Saved manual calculation lag. Omission means the workbook has no pending calculations. */
  readonly formulaPendingRevision?: number | undefined;
  /** Worksheets in display order. */
  readonly sheets: readonly WorkbookSheet[];
  /** Native workbook- and worksheet-scoped user names. */
  readonly definedNames?: readonly WorkbookDefinedName[] | undefined;
  /** Offline source caches by native external workbook slot. */
  readonly externalLinks?: readonly WorkbookExternalLink[] | undefined;
  /** Authored native charts and their worksheet data bindings. */
  readonly charts?: readonly WorkbookChart[] | undefined;
  /** Editable local raster drawings. */
  readonly pictures?: readonly WorkbookFloatingPicture[] | undefined;
  /** Removed picture identifiers reserved against stale operations. */
  readonly retiredPictureIds?: readonly string[] | undefined;
  /** Native shape and text box definitions. */
  readonly shapes?: readonly WorkbookFloatingShape[] | undefined;
  /** Deleted shapes held by workbook history. */
  readonly retiredShapeIds?: readonly string[] | undefined;
  /** Saved settings and previous extents for generated merge worksheets. */
  readonly tableMergeRecipes?: readonly WorkbookMergeRecipe[] | undefined;
  /** Native worksheet PivotTables and last-refreshed source values. */
  readonly pivotTables?: readonly WorkbookPivotTable[] | undefined;
  /** Native structured table definitions accepted into the workbook model. */
  readonly structuredTables?: readonly WorkbookStructuredTable[] | undefined;
  /** Worksheet notes and discussions in their current coordinates. */
  readonly commentThreads?: readonly WorkbookCommentThread[] | undefined;
  /** Local image media referenced by this snapshot, with one record per asset ID. */
  readonly imageAssets?: readonly WorkbookRasterAsset[] | undefined;
  /** Removed chart identities that pending requests must never resolve to new objects. */
  readonly retiredChartIds?: readonly string[] | undefined;
  /** Deleted worksheet identities that future operations must not reuse. */
  readonly retiredSheetIds?: readonly string[] | undefined;
}

/** Workbook layout at one revision, with worksheet inputs supplied by the reader. */
export type WorkbookPresentationMetadata = Pick<WorkbookSnapshot, "id" | "name" | "revision" | "dateSystem" | "structuredTables">
  & WorkbookPositionLog & { readonly sheets: readonly WorkbookWorksheetPresentation[] };

/** Lightweight directory entry for a worksheet. */
export interface WorkbookSheetSummary {
  /** Stable identity. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Native sheet visibility. Omission means visible. */
  readonly visibility?: WorkbookWorksheetVisibility | undefined;
  /** Opaque sRGB color of the worksheet tab, if assigned. */
  readonly tabColor?: string | undefined;
  /** Bounding rectangle of stored inputs, or null for a blank sheet. */
  readonly usedRange: WorkbookRange | null;
  /** Number of components if this worksheet presents a dashboard. */
  readonly dashboardComponents?: number | undefined;
  /** Last written range of a generated result with a saved merge configuration. */
  readonly mergeResult?: WorkbookRange | undefined;
  /** Whether this saved merge refreshes with its sources. */
  readonly mergeAutoRefresh?: boolean | undefined;
  /** Approved matching rule available for reuse with newly selected tables. */
  readonly reconciliationRule?: WorkbookReconciliationRule | undefined;
  /** Active range and size of its hidden rows, when the worksheet has a filter. */
  readonly autoFilter?: WorkbookFilterSummary | undefined;
  /** Saved worksheet and ordinary filter sorts. */
  readonly sorts?: WorkbookWorksheetSorts | undefined;
  /** Saved worksheet view when different from the default. */
  readonly view?: WorkbookWorksheetView | undefined;
}

/** Reversible sparse change to the authoritative cell inputs. */
export interface WorkbookCellChange {
  /** Affected address. */
  readonly address: WorkbookAddress;
  /** Previous input, or blank. */
  readonly before: WorkbookCell | null;
  /** New input, or blank. */
  readonly after: WorkbookCell | null;
  /** Independent change in the style at this address. */
  readonly format?: WorkbookCellFormatChange | undefined;
  /** Link metadata changed independently of the authored value. */
  readonly hyperlink?: WorkbookHyperlinkChange | undefined;
}

/** One calculation projection of a workbook. */
export interface WorkbookCalculation {
  /** Whether the evaluator uses iterative calculation settings from the checkpoint. */
  readonly supportsIteration?: true | undefined;
  /** Whether the evaluator supports deferring formula updates in a manual checkpoint. */
  readonly supportsManualCalculation?: true | undefined;
  /** @param value - Numeric input. @param pattern - Effective base number format.
   * @returns The value at displayed precision, using the same rounding as the native evaluator. */
  roundDisplayedNumber?(value: number, pattern: string | undefined): number;
  /** @param result - Scalar value or formula error from the active revision. @param pattern - Effective number format.
   * @returns Logical display text before layout clipping, using the workbook's date system. */
  formatResult?(result: WorkbookCellResult, pattern: string | undefined): string;
  /** @param snapshot - Authored formulas and their complete current results. @param appearance - Effective row visibility.
   * @param sheetId - Worksheet to recalculate, or undefined for the entire workbook.
   * @returns A complete calculation with the results outside that scope retained. */
  recalculate?(snapshot: WorkbookSnapshot, appearance: WorkbookAppearance | undefined,
    sheetId: string | undefined): Promise<readonly WorkbookStoredFormulaResult[]>;
  /** @param snapshot - Final authored inputs and currently available caches. @param appearance - Effective row visibility.
   * @param addresses - Newly authored formulas. @returns Complete results with these formulas evaluated once. */
  calculateEditedFormulas?(snapshot: WorkbookSnapshot, appearance: WorkbookAppearance | undefined,
    addresses: readonly WorkbookAddress[]): Promise<readonly WorkbookStoredFormulaResult[]>;
  /** @param sheetId - Source worksheet. @param ruleId - Source rule. @returns Calculated matches when available. */
  conditionalPreviewMatches?(sheetId: string, ruleId: string): WorkbookConditionalPreviewMatches | undefined;
  /** @param sheetId - Source worksheet. @param ruleId - Owning rule. @param formula - Authored numeric expression.
   * @returns A finite threshold, null for a resolved nonnumeric result, or undefined while unavailable. */
  conditionalThreshold?(sheetId: string, ruleId: string, formula: string): number | null | undefined;
  /** @param locale - Display language. @returns Immutable function documentation, when provided by the evaluator. */
  formulaFunctions?(locale: WorkbookFormulaHelpLocale): readonly WorkbookFormulaFunction[];
  /** @param target - Source formula cell or input rectangle. @param direction - Direct edge direction.
   * @returns Registered same-workbook dependency ranges from the current calculation. */
  traceFormula?(target: WorkbookRange, direction: WorkbookFormulaTraceDirection): Promise<readonly WorkbookRange[]>;
  /** @param probes - Expressions using the addresses and values of this projection.
   * @param logicalOnly - Require the literal logical value TRUE. The default also accepts nonzero numbers.
   * @returns The scalar truth value of each expression, in input order, without writing worksheet cells. */
  testFormulas?(probes: readonly WorkbookFormulaProbe[], logicalOnly?: boolean): Promise<readonly boolean[]>;
  /** @param changes - Checked input changes before the current projection is mutated.
   * @param conditionalFormats - Replaced display rules.
   * @returns Whether to stage the complete next revision using the ordinary factory instead of a sparse update. */
  requiresRebuild?(changes: readonly WorkbookCellChange[], conditionalFormats?: readonly WorkbookConditionalFormatChange[]): boolean;
  /** @returns An opaque identity for all settled formula locations, scalars, errors and spill outputs.
   * An adapter may return the same object after an edit only if every one of those results is unchanged. */
  resultIdentity?(): object;
  /** Rejects unsupported changes synchronously before any projection mutation or recovery.
   * @param changes - Proposed input changes. @param conditionalFormats - Proposed display rule changes. */
  validateChanges?(changes: readonly WorkbookCellChange[], conditionalFormats?: readonly WorkbookConditionalFormatChange[]): void;
  /** Applies one revision to the projection and waits for calculated values and derived styles.
   * @param changes - Sparse input changes. @param conditionalFormats - Changes to formula-driven display rules. */
  apply(changes: readonly WorkbookCellChange[], conditionalFormats?: readonly WorkbookConditionalFormatChange[]): Promise<void>;
  /** @returns Dynamic array output at the settled revision, including blocked sources. */
  spills?(): readonly WorkbookFormulaSpill[];
  /** Reads the computed result. @param address - Formula source or projected output. @returns Its result. */
  read(address: WorkbookAddress): WorkbookCellResult;
  /** @param address - Imported formula location.
   * @returns The comparison made for the current revision, or undefined when the inputs were not checked. */
  savedInputsMatch?(address: WorkbookAddress): boolean | undefined;
  /**
   * Translates a formula between two positions without editing the workbook.
   * @param formula - Excel formula at the source anchor.
   * @param rows - Relative movement by rows.
   * @param columns - Relative movement by columns.
   * @returns Formula at the destination.
   */
  translate(formula: string, rows: number, columns: number): string;
  /** @param edit - Formula and committed worksheet positions before a proposed structural edit.
   * @returns Formula with its references relocated, or a typed error if it cannot be remapped. */
  rewriteAxisReferences?(edit: WorkbookAxisFormulaEdit): string;
  /** @param edit - Formula and replaced worksheet lanes. @returns Formula with complete references following the source. */
  rewriteAxisMoveReferences?(edit: WorkbookAxisMoveFormulaEdit): string;
  /** @param edit - Formula and a regional insertion or deletion. @returns Formula in the shifted worksheet coordinates. */
  rewriteCellShiftReferences?(edit: WorkbookCellShiftFormulaEdit): string;
  /** @param edit - Moved block and formula ownership. @returns Formula with exact local references. */
  rewriteCellMoveReferences?(edit: WorkbookCellMoveFormulaEdit): string;
  /** @param formula - Authored expression. @param change - Effect of a stable worksheet directory edit.
   * @returns Rewritten references or an error if the effect cannot be proven. */
  rewriteWorksheetReferences?(formula: string, change: WorkbookWorksheetFormulaChange): string;
  /** Releases the projection and its resources. */
  close(): void;
}

/** Canonical calculation metadata and a temporary reader for the same revision. */
export interface WorkbookCalculationSource extends WorkbookPresentationMetadata,
  Pick<WorkbookSnapshot, "version" | "calculationSettings" | "formulaResults" | "formulaPendingRevision" | "definedNames" | "externalLinks"> {
  /** Visits populated positions in storage order during calculation startup. The reader expires once the candidate settles.
   * @param sheetId - Worksheet to visit. @param visit - Synchronous consumer of each immutable authored input. */
  visitInputs(sheetId: string, visit: (row: number, column: number, input: WorkbookCell) => void): void;
  /** Scheduled reading of opening inputs or an isolated numeric replacement, with the same order and expiry.
   * @param sheetId - Worksheet to visit. @param visit - Synchronous consumer of one immutable input.
   * @returns Completion after the last batch. Rejection discards the candidate. */
  visitInputsInBatches?(sheetId: string, visit: (row: number, column: number, input: WorkbookCell) => void): Promise<void>;
}

/** Opens and evaluates a projection at an authored revision. */
export interface WorkbookCalculationFactory {
  /** @param snapshot - Canonical authored checkpoint. @param appearance - Retained worksheet layout.
   * @returns Independent calculation projection. */
  (snapshot: WorkbookSnapshot, appearance?: WorkbookAppearance): Promise<WorkbookCalculation>;
  /** Optional adapter for a scheduled initial open. Does not opt into later numeric replacement transactions.
   * @param source - Temporary reader with a host scheduling point. @param appearance - Retained worksheet layout.
   * @returns Independent projection without references to the opening reader. */
  openInitialInputs?(source: WorkbookCalculationSource, appearance?: WorkbookAppearance): Promise<WorkbookCalculation>;
  /** @param source - Validated inputs for opening and atomic numeric replacements. @param appearance - Retained worksheet layout.
   * @returns Independent projection that can calculate without the input reader. */
  openFromInputs?(source: WorkbookCalculationSource, appearance?: WorkbookAppearance): Promise<WorkbookCalculation>;
}

/** Machine-readable failure codes carried by workbook operations. */
export type WorkbookErrorCode = "validation-blocked" | "validation-warning" | "closed" | "invalid-input" | "unknown-sheet" | "command-unavailable"
  | "permission-denied" | "stale-revision" | "operation-conflict" | "unknown-candidate"
  | "resource-limit" | "calculation-unavailable" | "calculation-failed";

import type { WorkbookNumberRequest, WorkbookNumberOptions } from "./numbers/types";
import type { WorkbookSortOptions } from "../data/types";
import type { WorkbookRowOrder } from "../structure/types";
import type { WorkbookValidationError } from "../data/validation/evaluation/evaluate";
import type { WorkbookExternalLink, WorkbookExternalLinkChange } from "../formula/external-links/types";
import type { WorkbookHyperlink } from "../presentation/hyperlink/types";
import type { WorkbookRasterAsset } from "../presentation/image/types";
import type { WorkbookCommand, WorkbookCommandCall, WorkbookCommandInfo, WorkbookCommandTarget } from "../commands/types";
import type { WorkbookAutoFilter, WorkbookFilterChange, WorkbookFilterColumn, WorkbookFilterEffect, WorkbookFilterColorChoice, WorkbookFilterColorSource, WorkbookIconChoice, WorkbookSortColorChoice } from "../data/types";
import type { WorkbookWorksheetSortChange, WorkbookWorksheetSorts } from "../data/sort/types";
import type { WorkbookPivotCache, WorkbookPivotChange, WorkbookPivotSummary, WorkbookPivotTable } from "../data/pivot/types";
import type { WorkbookStructuredTable, WorkbookStructuredTableChange } from "../data/structured-table/types";
import type { WorkbookCommentActor, WorkbookCommentChange, WorkbookCommentThread, WorkbookCommentWriteBasis } from "../comments/types";
import type { WorkbookAddress, WorkbookCalculationFactory, WorkbookCell, WorkbookCellChange, WorkbookCellRead, WorkbookCellResult, WorkbookPresentationMetadata, WorkbookRange, WorkbookSheetSummary, WorkbookSnapshot, WorkbookStoredCell } from "../model/types";
import type { WorkbookAggregate, WorkbookAggregateRequest, WorkbookRangePage, WorkbookRangeReadOptions, WorkbookSlice, WorkbookSliceRequest } from "../queries/types";
import type { WorkbookLocationQuery } from "../queries/location/types";
import type { WorkbookAppearance, WorkbookCellAppearance, WorkbookCellFormat, WorkbookSelectionAlignment, WorkbookSelectionFont } from "../presentation/types";
import type { WorkbookFloatingPicture, WorkbookPictureChange } from "../presentation/drawing/types";
import type { WorkbookFloatingShape, WorkbookShapeChange } from "../presentation/shape/types";
import type { WorkbookChart, WorkbookChartChange } from "../presentation/chart/types";
import type { WorkbookCheckboxChange } from "../presentation/checkbox/types";
import type { indexWorkbookMerges } from "../presentation/merge/model";
import type { WorkbookDataCleanupAction, WorkbookDataCleanupEffect, WorkbookDataCleanupPreview } from "../data/cleanup/types";
import type { WorkbookSearchFormatter, WorkbookSearchOptions, WorkbookSearchResult } from "../data/search/types";
import type { WorkbookDefinedName, WorkbookDefinedNameChange } from "../formula/names/types";
import type { WorkbookCalculationSettings, WorkbookCalculationSettingsChange } from "../formula/settings/types";
import type { WorkbookFormulaPendingChange, WorkbookFormulaResultsChange, WorkbookFormulaSpill, WorkbookFormulaSpillSummary, WorkbookRecalculation } from "../formula/results/types";
import type { WorkbookFormulaTraceOptions, WorkbookFormulaTracePage } from "../formula/types";
import type { WorkbookMergeAutoRefreshChange, WorkbookMergeRecipe, WorkbookMergeRecipeChange } from "../data/assembly/merge/types";
import type { WorkbookTableAssemblyAction, WorkbookTableAssemblyEffect, WorkbookTableAssemblyPreview } from "../data/assembly/types";
import type { WorkbookDuplicateFrequencyOptions, WorkbookDuplicateFrequencyPage } from "../data/duplicate-frequency/types";
import type { WorkbookConditionalColors, WorkbookConditionalFormat, WorkbookConditionalFormatChange, WorkbookConditionalIcon, WorkbookConditionalIconIdentity,
  WorkbookConditionalPreviewMatches } from "../presentation/conditional/types";
import type { WorkbookCellValidation, WorkbookValidationChange, WorkbookValidationRule } from "../data/validation/types";
import type { WorkbookMergeChange } from "../presentation/merge/types";
import type { WorkbookWorksheetView, WorkbookWorksheetViewChange } from "../presentation/view/types";
import type { WorkbookAxisFormulaEdit, WorkbookAxisMove, WorkbookAxisMoveFormulaEdit, WorkbookAxisSplice, WorkbookCellShift, WorkbookCellShiftFormulaEdit, WorkbookPositionEdit, WorkbookWorksheetChange, WorkbookWorksheetFormulaChange, WorkbookWorksheetIdentity } from "../structure/types";
import type { WorkbookFormulaFunction, WorkbookFormulaHelpLocale } from "../formula/types";
import type { WorkbookWorksheetOutline } from "../presentation/outline/types";
import type { WorkbookSourceTable } from "../presentation/table/styles/types";
import type { WorkbookAxisDimension, WorkbookDimensionAxis, WorkbookVisibleCellBands, WorkbookWorksheetDimensions, WorkbookWorksheetDimensionChange } from "../presentation/dimensions/types";
import type { WorkbookFillIntent, WorkbookFillModeChange } from "../data/fill/types";
import type { WorkbookPatternFillBands } from "../data/cleanup/pattern-fill/types";

/** One logical edit, made by a user, agent, or integration. */
export interface WorkbookEdit {
  /** Idempotency identity chosen by the caller. */
  readonly operationId: string;
  /** Exact revision the caller worked from. */
  readonly baseRevision: number;
  /** Commands applied in this order to one draft. */
  readonly commands: readonly WorkbookCommandCall<WorkbookCommandTarget>[];
}

/** Detached summary of a prepared batch. */
export interface WorkbookCandidate {
  /** Explicit recalculation scope and formula count for review. */
  readonly recalculation?: WorkbookRecalculation | undefined;
  /** Changed dynamic array results shown apart from authored cell changes. */
  readonly formulaSpillChanges?: WorkbookFormulaSpillSummary | undefined;
  /** Proposed change of workbook-wide formula iteration options. */
  readonly calculationSettingsChange?: WorkbookCalculationSettingsChange | undefined;
  /** Native name definitions proposed by the command. */
  readonly definedNameChanges?: readonly WorkbookDefinedNameChange[] | undefined;
  /** Identity passed to commit or cancel. */
  readonly id: string;
  /** Original operation identity. */
  readonly operationId: string;
  /** Revision before the planned change. */
  readonly baseRevision: number;
  /** Number of addresses whose inputs or formats will change. */
  readonly changedCells: number;
  /** Proposed structural changes, including operations in empty regions. */
  readonly axisSplices?: readonly WorkbookAxisSplice[] | undefined;
  /** Complete source and destination bands for row and column movement. */
  readonly axisMoves?: readonly WorkbookAxisMove[] | undefined;
  /** Regional insertions and deletions indicated in command order. */
  readonly cellShifts?: readonly WorkbookCellShift[] | undefined;
  /** Cell rectangles whose rows will be reordered, excluding any header. */
  readonly sortedRanges?: readonly WorkbookRange[] | undefined;
  /** Cell rectangles whose columns will be reordered. */
  readonly sortedColumnRanges?: readonly WorkbookRange[] | undefined;
  /** Proposed worksheet filter changes and their visibility counts. */
  readonly filterEffects?: readonly WorkbookFilterEffect[] | undefined;
  /** Proposed changes to the saved sorting criteria. */
  readonly sortChanges?: readonly WorkbookWorksheetSortChange[] | undefined;
  /** Proposed saved worksheet view changes. */
  readonly viewChanges?: readonly WorkbookWorksheetViewChange[] | undefined;
  /** Proposed size and manual visibility changes. */
  readonly dimensionChanges?: readonly WorkbookWorksheetDimensionChange[] | undefined;
  /** Proposed chart insertions, updates and removals. */
  readonly chartChanges?: readonly WorkbookChartChange[] | undefined;
  /** Exact floating picture differences. */
  readonly pictureChanges?: readonly WorkbookPictureChange[] | undefined;
  /** Exact shape and text box differences. */
  readonly shapeChanges?: readonly WorkbookShapeChange[] | undefined;
  /** Native PivotTable and cache changes proposed by the command. */
  readonly pivotChanges?: readonly WorkbookPivotChange[] | undefined;
  /** Proposed native table definitions and their prior state. */
  readonly structuredTableChanges?: readonly WorkbookStructuredTableChange[] | undefined;
  /** Proposed edits to cell discussions. */
  readonly commentChanges?: readonly WorkbookCommentChange[] | undefined;
  /** Proposed merge rectangle insertions and removals. */
  readonly mergeChanges?: readonly WorkbookMergeChange[] | undefined;
  /** Changed worksheet validation definitions. */
  readonly validationChanges?: readonly WorkbookValidationChange[] | undefined;
  /** Proposed checkbox coverage changes. */
  readonly checkboxChanges?: readonly WorkbookCheckboxChange[] | undefined;
  /** Conditional style changes, including priority and exact affected ranges. */
  readonly conditionalFormatChanges?: readonly WorkbookConditionalFormatChange[] | undefined;
  /** Scope and counters for the workbook cleanup operations. */
  readonly cleanupEffects?: readonly WorkbookDataCleanupEffect[] | undefined;
  /** Actual source and output ranges of split and combine operations. */
  readonly tableAssemblyEffects?: readonly WorkbookTableAssemblyEffect[] | undefined;
  /** Changes of the setting on saved merge results. */
  readonly mergeAutoRefreshChanges?: readonly WorkbookMergeAutoRefreshChange[] | undefined;
  /** Number of stored inputs the candidate will clear. */
  readonly clearedInputs?: number | undefined;
  /** Proposed visible worksheet directory changes. */
  readonly worksheetChanges?: readonly WorkbookWorksheetChange[] | undefined;
  /** A bounded sample of before-and-after inputs. */
  readonly sample: readonly WorkbookCellChange[];
  /** All originally requested target ranges. */
  readonly ranges: readonly WorkbookRange[];
  /** Highest effect of the named commands. */
  readonly risk: "write" | "policy";
}

/** Result of a committed edit or an edit that was already satisfied. */
export interface WorkbookReceipt {
  /** A mode change restored the original cells and removed the fill's entire undo action. */
  readonly fillReverted?: true | undefined;
  /** A source directory or cache changed at this revision. */
  readonly externalLinksChanged?: true | undefined;
  /** Explicit scope whose results were published or restored. */
  readonly recalculation?: WorkbookRecalculation | undefined;
  /** Published formula iteration options before and after recalculation. */
  readonly calculationSettingsChange?: WorkbookCalculationSettingsChange | undefined;
  /** Native name definitions published with this revision. */
  readonly definedNameChanges?: readonly WorkbookDefinedNameChange[] | undefined;
  /** Logical edit identity. */
  readonly operationId: string;
  /** Workbook revision before publication. */
  readonly baseRevision: number;
  /** Workbook revision after publication. */
  readonly revision: number;
  /** For a packed local operation, reread values in this rectangle instead of consuming a sparse patch. */
  readonly numericRange?: WorkbookRange | undefined;
  /** Number of changed cell values. A checkpoint restoration reports its source revision instead. */
  readonly changedCells: number;
  /** Historical content revision whose complete workbook state was installed, if any. */
  readonly restoredFromRevision?: number | undefined;
  /** Positional edits published by this operation, including inverse edits on undo. */
  readonly axisSplices?: readonly WorkbookAxisSplice[] | undefined;
  /** Moves to final whole-row or whole-column positions, in their applied order. */
  readonly axisMoves?: readonly WorkbookAxisMove[] | undefined;
  /** Regional changes published with the revision, inverted on undo. */
  readonly cellShifts?: readonly WorkbookCellShift[] | undefined;
  /** Cell rectangles whose rows were reordered. */
  readonly sortedRanges?: readonly WorkbookRange[] | undefined;
  /** Cell rectangles whose columns were reordered. */
  readonly sortedColumnRanges?: readonly WorkbookRange[] | undefined;
  /** Published changes of the worksheet filter rules or masks. */
  readonly filterEffects?: readonly WorkbookFilterEffect[] | undefined;
  /** Saved criteria before and after publication. */
  readonly sortChanges?: readonly WorkbookWorksheetSortChange[] | undefined;
  /** Exact worksheet view settings before and after publication. */
  readonly viewChanges?: readonly WorkbookWorksheetViewChange[] | undefined;
  /** Exact dimensions changed by this operation. */
  readonly dimensionChanges?: readonly WorkbookWorksheetDimensionChange[] | undefined;
  /** Exact native chart differences for the renderer and replicas. */
  readonly chartChanges?: readonly WorkbookChartChange[] | undefined;
  /** Exact floating picture differences. */
  readonly pictureChanges?: readonly WorkbookPictureChange[] | undefined;
  /** Exact shape and text box differences. */
  readonly shapeChanges?: readonly WorkbookShapeChange[] | undefined;
  /** Native PivotTable and cache changes published with the generated cells. */
  readonly pivotChanges?: readonly WorkbookPivotChange[] | undefined;
  /** Native table definitions changed by this revision. */
  readonly structuredTableChanges?: readonly WorkbookStructuredTableChange[] | undefined;
  /** Exact published discussion changes for workbench and replicas. */
  readonly commentChanges?: readonly WorkbookCommentChange[] | undefined;
  /** Published merge rectangle insertions and removals. */
  readonly mergeChanges?: readonly WorkbookMergeChange[] | undefined;
  /** Changed worksheet validation definitions. */
  readonly validationChanges?: readonly WorkbookValidationChange[] | undefined;
  /** Newly published checkbox coverage changes. */
  readonly checkboxChanges?: readonly WorkbookCheckboxChange[] | undefined;
  /** Committed changes of the rules and their priorities. */
  readonly conditionalFormatChanges?: readonly WorkbookConditionalFormatChange[] | undefined;
  /** Scope and counters for the workbook cleanup operations. */
  readonly cleanupEffects?: readonly WorkbookDataCleanupEffect[] | undefined;
  /** Actual source and output ranges of split and combine operations. */
  readonly tableAssemblyEffects?: readonly WorkbookTableAssemblyEffect[] | undefined;
  /** Published changes of the setting on saved merge results. */
  readonly mergeAutoRefreshChanges?: readonly WorkbookMergeAutoRefreshChange[] | undefined;
  /** Published directory changes in transaction order. */
  readonly worksheetChanges?: readonly WorkbookWorksheetChange[] | undefined;
}

/** Published change, after calculation and permission checks. */
export interface WorkbookRevisionEvent {
  /** Effect on workbook history. */
  readonly kind: "commit" | "undo" | "redo";
  /** Operation result. */
  readonly receipt: WorkbookReceipt;
  /** Full sparse patch. Local packed operations instead invalidate receipt.numericRange. */
  readonly changes: readonly WorkbookCellChange[];
  /** Exact position changes in publication order, available for projections and replication. */
  readonly positionEdits?: readonly WorkbookPositionEdit[] | undefined;
  /** Exact filter changes in the revision's worksheet coordinates. */
  readonly filterChanges?: readonly WorkbookFilterChange[] | undefined;
}

/** A workbook's readable outline for the current revision. */
export interface WorkbookDirectory {
  /** Non-default formula calculation options at this revision. */
  readonly calculationSettings?: WorkbookCalculationSettings | undefined;
  /** Manual caches may reflect inputs from an earlier revision. */
  readonly calculationPending?: true | undefined;
  /** Workbook identity. */
  readonly id: string;
  /** Workbook display name. */
  readonly name: string;
  /** Content revision. */
  readonly revision: number;
  /** Sheets in their display order. */
  readonly sheets: readonly WorkbookSheetSummary[];
  /** Chart objects and their local workbook references. */
  readonly charts?: readonly WorkbookChart[] | undefined;
  /** Floating images, without their binary resources. */
  readonly pictures?: readonly WorkbookFloatingPicture[] | undefined;
  /** Shapes and text boxes in the current directory. */
  readonly shapes?: readonly WorkbookFloatingShape[] | undefined;
  /** PivotTable layouts without their underlying cached rows. */
  readonly pivotTables?: readonly WorkbookPivotSummary[] | undefined;
  /** Supported workbook and local worksheet names. */
  readonly definedNames?: readonly WorkbookDefinedName[] | undefined;
  /** Native structured tables with their named columns, physical ranges and filter states. */
  readonly structuredTables?: readonly (Omit<WorkbookSourceTable, "elements"> & Pick<WorkbookStructuredTable, "sorts">)[] | undefined;
}

/** Trusted configuration for a workbook session. */
export interface WorkbookSessionOptions {
  /** Trusted Normal font digit width in CSS pixels, used when resolving picture placement edits. */
  readonly drawingDigitWidth?: number | undefined;
  /** Opens a replaceable calculation projection, including recovery from its last checkpoint. */
  readonly calculation?: WorkbookCalculationFactory | undefined;
  /** Optional host scheduling point between batches of 16,384 inputs per sheet during initial calculation.
   * @returns Permission to resume, or a rejection to abandon opening. */
  readonly yieldDuringOpen?: (() => Promise<void>) | undefined;
  /** Immutable display basis of an imported workbook, retained alongside its checkpoint. */
  readonly appearance?: WorkbookAppearance | undefined;
  /** Per-sheet diagnostics for source structures that cannot yet be relocated. */
  readonly axisRestrictions?: ReadonlyMap<string, string> | undefined;
  /** Source parts that cannot follow a regional shift. Defaults to the axis restrictions for older hosts. */
  readonly cellShiftRestrictions?: ReadonlyMap<string, string> | undefined;
  /** Per-sheet diagnostics for original parts that depend on individual cell positions. */
  readonly sortRestrictions?: ReadonlyMap<string, string> | undefined;
  /** Per-sheet reasons the source's native pane configuration cannot be replaced. */
  readonly freezeRestrictions?: ReadonlyMap<string, string> | undefined;
  /** Per-sheet reasons the native print layout cannot be edited or used for preview. */
  readonly printLayoutRestrictions?: ReadonlyMap<string, string> | undefined;
  /** Diagnostic when a source workbook's directory cannot safely change. */
  readonly worksheetRestriction?: string | undefined;
  /** Commands added to or overriding the built-in registry. */
  readonly commands?: Readonly<Record<string, WorkbookCommand>> | undefined;
  /** @returns Whether the session currently accepts writes. */
  readonly isEditable?: (() => boolean) | undefined;
  /** @param ranges - Exact requested write scopes. @returns Whether this actor may write them. */
  readonly authorizeWrite?: ((ranges: readonly WorkbookRange[]) => boolean) | undefined;
  /** @returns Trusted current discussion identity, or null when it may not write comments. */
  readonly commentActor?: (() => WorkbookCommentActor | null) | undefined;
}

/** Additional checks specific to one write client. */
export interface WorkbookCommitOptions {
  /** Accepts advisory validation warnings for this exact edit at its prepared revision. */
  readonly acceptValidationWarnings?: boolean | undefined;
  /** Lets a remote authority check whether direct literal cell input still has disjoint targets. */
  readonly rebaseLiterals?: boolean | undefined;
  /** Cancels a pending commit until publication begins. */
  readonly signal?: AbortSignal | undefined;
  /** @returns Whether this client is still authorized before and after calculation. */
  readonly authorize?: (() => boolean) | undefined;
}

/** Read access to an isolated, calculated workbook candidate during its inspection callback. */
export type WorkbookCandidateView = Pick<WorkbookSession, "calculationPending" | "directory" | "sheetName" | "readCell" | "readRange" | "slice" | "aggregate">;

/** Native queries tied to the latest calculation checkpoint of an open staged edit. */
export type WorkbookStagedView = WorkbookCandidateView & Pick<WorkbookSession,
  "mergedRanges" | "dataValidations" | "checkboxRanges" | "previewDataCleanup" | "conditionalFormats"
  | "duplicateFrequencies" | "previewTableAssembly" | "evaluateTableAssembly" | "worksheetOutline" | "commentThreads" | "traceFormula">;

/** Summary returned after one successful stage. */
export interface WorkbookStagedStep {
  /** Calculated formula scope in the draft. */
  readonly recalculation?: WorkbookRecalculation | undefined;
  /** Changed dynamic array results at this stage. */
  readonly formulaSpillChanges?: WorkbookFormulaSpillSummary | undefined;
  /** Changes to the calculation options of the draft. */
  readonly calculationSettingsChange?: WorkbookCalculationSettingsChange | undefined;
  /** Number of changed authored cells, measured against the published revision. */
  readonly changedCells: number;
  /** Number of changed chart objects, measured against the published revision. */
  readonly chartChangeCount?: number | undefined;
  /** Count of proposed floating picture changes. */
  readonly pictureChangeCount?: number | undefined;
  /** Count of staged shape changes. */
  readonly shapeChangeCount?: number | undefined;
  /** Number of worksheets with draft changes to saved sort criteria. */
  readonly sortChangeCount?: number | undefined;
  /** Count of positional edits so far, for expiring coordinate references. */
  readonly positionChanges: number;
}

/** Candidate sealed from the accumulated changes. */
export interface WorkbookStagedCandidate {
  /** Ordinary candidate that can be approved, committed, or cancelled. */
  readonly candidate: WorkbookCandidate;
  /** Data validation advice to include in the approval, if present. */
  readonly validationWarning?: WorkbookValidationError | undefined;
}

/** A request-owned edit whose steps are calculated in isolation from the workbook. */
export interface WorkbookStagedEdit {
  /** @param calls - Ordered commands targeting the latest draft coordinates. @returns Calculated step summary. */
  append(calls: WorkbookEdit["commands"]): Promise<WorkbookStagedStep>;
  /** @param read - Synchronous query of the current calculation. @returns Detached query result. */
  inspect<Result>(read: (view: WorkbookStagedView) => Result): Result;
  /** @returns The one candidate for the complete edit, releasing the calculation checkpoint. */
  prepare(): WorkbookStagedCandidate;
  /** Releases the draft without publishing a revision. */
  discard(): void;
}

/** Revision-bound data for initializing a worksheet display. */
export interface WorkbookPresentationRead extends WorkbookPresentationMetadata {
  /** @param sheetId - Live worksheet to visit. @param visit - Synchronous reader of each authored input, in storage order. */
  visitInputs(sheetId: string, visit: WorkbookPresentationInputVisitor): void;
  /** @param sheetId - Sheet at this published revision. @param visit - Synchronous reader of each input.
   * @param pause - Schedule between batches of up to 16,384 positions. Reject to stop the visit.
   * @returns Completion when the same session and revision are still current. */
  visitInputsInBatches?(sheetId: string, visit: WorkbookPresentationInputVisitor, pause: () => Promise<void>): Promise<void>;
}

/** @param row - Zero-based worksheet row. @param column - Zero-based worksheet column.
 * @param input - Authored value. @param formulaResult - Published calculation status for a formula input. */
export type WorkbookPresentationInputVisitor = (row: number, column: number, input: WorkbookCell, formulaResult?: WorkbookCellResult) => void;

/** The engine-neutral, single-writer workbook session. */
export interface WorkbookSession {
  /** @returns Current workbook-wide formula calculation options. */
  calculationSettings(): WorkbookCalculationSettings;
  /** @returns Whether formula results might be stale under the manual calculation mode. */
  calculationPending(): boolean;
  /** @returns Calculated dynamic array outputs in the current published revision. */
  formulaSpills(): readonly WorkbookFormulaSpill[];
  /** @returns Current detached name definitions. */
  definedNames(): readonly WorkbookDefinedName[];
  /** @returns Source labels and offline caches in native link order. */
  externalLinks(): readonly WorkbookExternalLink[];
  /** Native date system used by the worksheet and its validation bounds. */
  readonly dateSystem: "1900" | "1904";
  /** Stable workbook identity, including across checkpoints. */
  readonly id: string;
  /** Latest committed content revision. */
  readonly revision: number;
  /** @returns Whether the session is open. */
  isOpen(): boolean;
  /** @returns Whether the host currently permits writes. */
  isEditable(): boolean;
  /** @returns The installed command catalog for this session. */
  commands(): readonly WorkbookCommandInfo[];
  /** @param locale - Display language, defaulting to English. @returns Function guidance from the installed evaluator. */
  formulaFunctions(locale?: WorkbookFormulaHelpLocale): readonly WorkbookFormulaFunction[];
  /** @param target - Formula cell or input rectangle. @param options - Direction, revision and pagination.
   * @returns Direct, registered relationships without changing authored inputs or history. */
  traceFormula(target: WorkbookRange, options: WorkbookFormulaTraceOptions): Promise<WorkbookFormulaTracePage>;
  /** @returns Current workbook outline. */
  directory(): WorkbookDirectory;
  /** @returns Current worksheet order and names without resolving cell bounds. */
  worksheets(): readonly WorkbookWorksheetIdentity[];
  /** @returns Current charts in drawing order. */
  charts(): readonly WorkbookChart[];
  /** @returns Current editable floating pictures. */
  pictures(): readonly WorkbookFloatingPicture[];
  /** @returns Current editable shapes and text boxes. */
  shapes(): readonly WorkbookFloatingShape[];
  /** @returns Current editable pivots in the workbook. */
  pivotTables(): readonly WorkbookPivotTable[];
  /** @param sheetId - Worksheet owning the tables. @returns Published table definitions resolved for presentation. */
  structuredTableLayouts(sheetId: string): readonly WorkbookSourceTable[];
  /** @param address - Physical cell. @returns Its native table layout, if covered. */
  structuredTableAt(address: WorkbookAddress): WorkbookSourceTable | undefined;
  /** @returns Immutable notes and discussions at the current revision. */
  commentThreads(): readonly WorkbookCommentThread[];
  /** @param target - Query rectangle. @returns Discussions whose coverage intersects it. */
  commentThreadsIn(target: WorkbookRange): readonly WorkbookCommentThread[];
  /** @param cell - Worksheet coordinate. @returns Its current thread or null. */
  cellCommentAt(cell: WorkbookAddress): WorkbookCommentThread | null;
  /** @returns Current host-supplied discussion identity for the workbench. */
  commentActor(): WorkbookCommentActor | null;
  /** @param range - Worksheet region with a header. @returns Typed source data at the published revision. */
  readPivotSource(range: WorkbookRange): WorkbookPivotCache;
  /** @param sheetId - Worksheet owner. @param target - Optional rectangle of interest. @returns Its matching complete merged ranges. */
  mergedRanges(sheetId: string, target?: WorkbookRange): readonly WorkbookRange[];
  /** @param sheetId - Worksheet owner. @param target - Optional rectangle of interest. @returns Matching rules. */
  dataValidations(sheetId: string, target?: WorkbookRange): readonly WorkbookValidationRule[];
  /** @param sheetId - Target worksheet. @param target - Optional query area. @returns Intersecting checkbox areas. */
  checkboxRanges(sheetId: string, target?: WorkbookRange): readonly WorkbookRange[];
  /** @param sheetId - Worksheet owner. @param target - Optional scope of interest. @returns Matching rules in priority order. */
  conditionalFormats(sheetId: string, target?: WorkbookRange): readonly WorkbookConditionalFormat[];
  /** @param sheetId - Source worksheet. @param ruleId - Source rule. @returns Matches at the published revision. */
  conditionalPreviewMatches(sheetId: string, ruleId: string): WorkbookConditionalPreviewMatches | undefined;
  /** @param sheetId - Source worksheet. @param ruleId - Owning rule. @param formula - Authored numeric expression.
   * @returns A finite threshold, null for a resolved nonnumeric result, or undefined while unavailable. */
  conditionalThreshold(sheetId: string, ruleId: string, formula: string): number | null | undefined;
  /** @param range - Source rectangle. @param options - Page size and optional header exclusion. @returns Repeated values at the current revision. */
  duplicateFrequencies(range: WorkbookRange, options?: WorkbookDuplicateFrequencyOptions): WorkbookDuplicateFrequencyPage;
  /** @param range - Input region in this workbook. @param action - Requested interpretation.
   * @returns Bounded output preview without publishing edits. */
  previewDataCleanup(range: WorkbookRange, action: WorkbookDataCleanupAction): WorkbookDataCleanupPreview;
  /** @param range - Default input selection. @param action - Table organization options. @param viewRows - Optional row mask for a filter export preview.
   * @returns Output sizes, sample cells and overwrite impact at the current revision. */
  previewTableAssembly(range: WorkbookRange, action: WorkbookTableAssemblyAction, viewRows?: readonly number[]): WorkbookTableAssemblyPreview;
  /** @param range - Default input selection. @param action - Table organization options, including formula criteria.
   * @returns The same preview after any required calculation at the captured revision. */
  evaluateTableAssembly(range: WorkbookRange, action: WorkbookTableAssemblyAction): Promise<WorkbookTableAssemblyPreview>;
  /** @param range - Default input selection. @param action - Table organization options. @param viewRows - Optional row mask for a filter export.
   * @returns Independent data-only workbooks available for file export. */
  tableAssemblyCopies(range: WorkbookRange, action: WorkbookTableAssemblyAction, viewRows?: readonly number[]): readonly WorkbookSnapshot[];
  /** @returns Saved merge configurations bound to existing result worksheets. */
  tableMergeRecipes(): readonly WorkbookMergeRecipe[];
  /** @param address - Cell whose rule to read. @returns Its current rule and typed list options, if any. */
  validationAt(address: WorkbookAddress): WorkbookCellValidation | null;
  /** @param sheetId - Worksheet to edit. @returns Source-specific reason its rows and columns cannot be moved. */
  axisRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Worksheet to edit. @returns Source-specific reason its cells cannot be shifted. */
  cellShiftRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Worksheet to sort. @returns Source-specific reason its cell data cannot be sorted. */
  sortRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Worksheet for freezing. @returns Source-specific reason its panes cannot be edited. */
  freezeRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Worksheet to print. @returns Unsupported native print settings, if present. */
  printLayoutRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Live worksheet. @returns Current saved view settings. */
  worksheetView(sheetId: string): WorkbookWorksheetView;
  /** @param sheetId - Live worksheet. @returns Its immutable outline geometry and fold state. */
  worksheetOutline(sheetId: string): WorkbookWorksheetOutline | undefined;
  /** @param sheetId - Worksheet owner. @param axis - Dimension axis. @param index - Zero-based index.
   * @returns Effective size and manual visibility without applying filter state. */
  readAxisDimension(sheetId: string, axis: WorkbookDimensionAxis, index: number): WorkbookAxisDimension;
  /** @param sheetId - Stable worksheet ID. @returns User-visible sheet name. */
  sheetName(sheetId: string): string;
  /** @param address - Starting cell of a possible data block. @returns Bounds of the connected authored inputs. */
  dataRegion(address: WorkbookAddress): WorkbookRange;
  /** @param sheetId - Live worksheet. @returns The worksheet-level filter or null. */
  autoFilter(sheetId: string): WorkbookAutoFilter | null;
  /** @param range - Filter region including its header. @param columns - Criteria with absolute column indices.
   * @param reference - Optional fixed local date for a batch of projections.
   * @returns Evaluated filter for the current revision, without publishing a workbook edit. */
  previewFilter(range: WorkbookRange, columns: readonly WorkbookFilterColumn[], reference?: Date): WorkbookAutoFilter;
  /** @param range - Worksheet region and optional header. @param options - Personal row sort keys.
   * @param hiddenRows - Effective local filter mask, or omitted to use published conditions.
   * @returns Source-to-display order without modifying the workbook. */
  previewRowSort(range: WorkbookRange, options: WorkbookSortOptions, hiddenRows?: readonly number[]): WorkbookRowOrder | undefined;
  /** @param sheetId - Live worksheet. @returns Sorted rows hidden by any published filter of the worksheet. */
  filteredRows(sheetId: string): readonly number[];
  /** @param address - Location to read. @returns Current authored input and evaluation state. */
  readCell(address: WorkbookAddress): WorkbookCellRead;
  /** @param range - Area to visit synchronously at the current revision.
   * @returns Only cells with authored inputs, in storage order, with their evaluation state. */
  readInputCells(range: WorkbookRange): Iterable<WorkbookCellRead>;
  /** @param range - Physical area to inspect at this revision.
   * @returns Each position with an authored input or an explicit link once, without reading calculated results. */
  readContentPositions?(range: WorkbookRange): Iterable<WorkbookAddress>;
  /** @param ranges - Search the union of areas on each worksheet in first-occurrence order. @param options - Content and matching options.
   * @param formatValue - Optional formatter for calculated or literal values.
   * @returns Cell matches bound to a single committed revision. */
  findCells(ranges: readonly WorkbookRange[], options: WorkbookSearchOptions, formatValue?: WorkbookSearchFormatter): WorkbookSearchResult;
  /** @param anchor - Current worksheet cell and comparison position. @param query - Condition and optional selection.
   * @param rows - Effective view filter for visible-cell location, defaulting to the published filter.
   * @returns Disjoint worksheet areas whose cells meet the condition, without publishing an edit. */
  locateCells(anchor: WorkbookAddress, query: WorkbookLocationQuery, rows?: readonly number[]): readonly WorkbookRange[];
  /** @param address - Worksheet cell. @returns Its explicit hyperlink or null. */
  readHyperlink(address: WorkbookAddress): WorkbookHyperlink | null;
  /** @param address - Location to inspect. @returns Effective cell format. */
  readFormat(address: WorkbookAddress): WorkbookCellAppearance;
  /** @param address - Location to compare. @param source - Cell fill or font.
   * @returns Effective RGB. Null indicates no fill, and undefined indicates unrepresented paint. */
  readDataColor(address: WorkbookAddress, source: WorkbookFilterColorSource): string | null | undefined;
  /** @param address - A cell at the current revision. @returns Calculated color overrides when their formulas are available. */
  readConditionalColors(address: WorkbookAddress): WorkbookConditionalColors | undefined;
  /** @param address - A cell at the current revision. @returns Its displayed conditional icon, if calculation is available. */
  readConditionalIcon(address: WorkbookAddress): WorkbookConditionalIcon | undefined;
  /** @param address - A cell at the current revision. @returns Its displayed glyph or null, requiring completed calculation. */
  readDataIcon(address: WorkbookAddress): WorkbookConditionalIconIdentity | null;
  /** @param range - Filter data in a single column. @returns Distinct glyphs and counts, including no icon. */
  filterIconChoices(range: WorkbookRange): readonly WorkbookIconChoice[];
  /** @param range - Data of one sort key. @param axis - Records being moved. @returns Glyphs present in visible records. */
  sortIconChoices(range: WorkbookRange, axis?: "row" | "column"): readonly WorkbookIconChoice[];
  /** @param range - Data rows in one column, excluding the heading. @param source - Direct color layer.
   * @returns Distinct choices and row counts in the current revision. */
  filterColorChoices(range: WorkbookRange, source: WorkbookFilterColorSource): readonly WorkbookFilterColorChoice[];
  /** @param range - Data portion of one key column or row. @param source - Cell fill or font.
   * @param axis - Axis of records being moved. Defaults to rows.
   * @returns Effective colors of visible records, including a separate no-fill choice. */
  sortColorChoices(range: WorkbookRange, source: WorkbookFilterColorSource, axis?: "row" | "column"): readonly WorkbookSortColorChoice[];
  /** @param range - Physical selection. @param rows - Optional sorted filter mask in place of the shared filter.
   * @returns Visible intervals after filtering, manual hiding and outline folding on both axes. */
  visibleCellBands(range: WorkbookRange, rows?: readonly number[]): WorkbookVisibleCellBands;
  /** @param range - Format selection. @param rows - Optional sorted view filter mask. @returns Shared alignment of visible cells in each direction. */
  readAlignment(range: WorkbookRange, rows?: readonly number[]): WorkbookSelectionAlignment;
  /** @param range - Font and fill selection. @param rows - Optional sorted view filter mask.
   * @returns Common direct properties, or null when no targets are visible. */
  readSelectionFont(range: WorkbookRange, rows?: readonly number[]): WorkbookSelectionFont | null;
  /** @param address - Location to inspect. @param rows - Optional sorted view filter mask. @returns Whether its row or column is hidden. */
  isCellHidden(address: WorkbookAddress, rows?: readonly number[]): boolean;
  /** @param range - Physical area. @returns Whether a manual or outline-hidden dimension intersects the area, independent of filters. */
  hasHiddenDimensions(range: WorkbookRange): boolean;
  /** @param range - Rectangle to read. @param options - Pagination. @returns A bounded, ordered page. */
  readRange(range: WorkbookRange, options?: WorkbookRangeReadOptions): WorkbookRangePage;
  /** @param request - Projection, filters and pagination. @returns Page and counts for the full filtered range. */
  slice(request: WorkbookSliceRequest): WorkbookSlice;
  /** @param request - Numeric operation and scope. @returns Result computed over all matching rows. */
  aggregate(request: WorkbookAggregateRequest): WorkbookAggregate;
  /** @param request - Ordered edit on an explicit base revision. @returns Detached candidate and sample. */
  prepare(request: WorkbookEdit): WorkbookCandidate;
  /** @param request - Numeric rectangle at an explicit local revision.
   * @param options - Cancellation, progress and current permissions.
   * @returns A single reversible publication. Unavailable in journalled and shared sessions. */
  transformNumbers?(request: WorkbookNumberRequest, options?: WorkbookNumberOptions): Promise<WorkbookReceipt>;
  /** @param request - Last fill identity and the replacement mode. @param options - Caller's authority and validation choice.
   * @returns The replacement receipt, sharing the original fill's undo action. */
  changeFillMode(request: WorkbookFillModeChange, options?: WorkbookCommitOptions): Promise<WorkbookReceipt>;
  /** @param request - Identity and original revision of the full edit. @param options - Lifetime and current caller policy.
   * @returns Local transaction when the publication authority supports staging. */
  beginStagedEdit?(request: Omit<WorkbookEdit, "commands">, options?: Pick<WorkbookCommitOptions, "signal" | "authorize">): WorkbookStagedEdit;
  /** @param id - Pending candidate identity. @param read - Native queries to perform on its calculated result.
   * @param options - Cancellation and live caller policy. @returns The callback result without publishing a revision. */
  inspectCandidate<Result>(id: string, read: (view: WorkbookCandidateView) => Result | Promise<Result>,
    options?: Pick<WorkbookCommitOptions, "signal" | "authorize">): Promise<Result>;
  /** @param id - Candidate identity. @param options - Cancellation and client policy. @returns Canonical receipt. */
  commit(id: string, options?: WorkbookCommitOptions): Promise<WorkbookReceipt>;
  /** @param id - Candidate to discard. @returns Whether it was pending. */
  cancel(id: string): boolean;
  /** @param operationId - Logical operation identity. @returns Canonical receipt when settled. */
  getReceipt(operationId: string): WorkbookReceipt | undefined;
  /** @param operationId - Undo operation identity.
   * @param expectedRevision - Only start a new undo at this published revision.
   * @returns The receipt, or null if the target is stale or the undo stack is empty. */
  undo(operationId: string, expectedRevision?: number): Promise<WorkbookReceipt | null>;
  /** @param operationId - Redo operation identity.
   * @param expectedRevision - Only start a new redo at this published revision.
   * @returns The receipt, or null if the target is stale or the redo stack is empty. */
  redo(operationId: string, expectedRevision?: number): Promise<WorkbookReceipt | null>;
  /** @returns Availability for the canonical local history. */
  history(): { readonly undo: boolean; readonly redo: boolean };
  /** @returns Local save position for equality comparisons within this session. Never use it as an edit revision. */
  historyPosition?(): number;
  /** @param listener - Consumer of committed patches. @returns Unsubscribe function. */
  subscribe(listener: (event: WorkbookRevisionEvent) => void): () => void;
  /** @param listener - Closure observer. @returns Unsubscribe function. */
  onClose(listener: () => void): () => void;
  /** @param id - Media identity registered for this workbook. @returns The immutable local image resource. */
  imageAsset(id: string): WorkbookRasterAsset | undefined;
  /** @returns The current layout and read access to its sparse inputs, when supported by this session. */
  readPresentation?(): WorkbookPresentationRead;
  /** @returns The current detached checkpoint. */
  snapshot(): WorkbookSnapshot;
  /** Releases candidates, observers, and the calculation projection. */
  close(): Promise<void>;
}

/** Validated in-memory patch and the data needed to revalidate publication. */
export interface WorkbookDraft {
  /** Original samples and parameters for an edit containing only a native fill. */
  readonly fill?: WorkbookFillIntent | undefined;
  /** Versioned settings written with the generated merged tables. */
  readonly mergeRecipeChanges?: readonly WorkbookMergeRecipeChange[] | undefined;
  /** Request for an explicit calculation with any automatic merge effects. */
  readonly recalculation?: WorkbookRecalculation | undefined;
  /** Resolved values exchanged by the journal and author history. */
  readonly formulaResultsChange?: WorkbookFormulaResultsChange | undefined;
  /** Exact version of the last pending calculation before and after the change. */
  readonly formulaPendingChange?: WorkbookFormulaPendingChange | undefined;
  /** Reversible change of calculation options for the entire workbook. */
  readonly calculationSettingsChange?: WorkbookCalculationSettingsChange | undefined;
  /** Source changes recorded with the destination inputs and formula results. */
  readonly externalLinkChanges?: readonly WorkbookExternalLinkChange[] | undefined;
  /** Reversible workbook- and sheet-scoped definitions. */
  readonly definedNameChanges?: readonly WorkbookDefinedNameChange[] | undefined;
  /** Inputs authored as part of a structural batch, excluding pure coordinate moves. */
  readonly validationInputs?: readonly WorkbookCellChange[] | undefined;
  /** Added or replaced formula positions that need their first calculation in manual mode. */
  readonly authoredFormulas?: readonly WorkbookAddress[] | undefined;
  /** New portable assets referenced by the resulting cell changes. */
  readonly imageAssets?: readonly WorkbookRasterAsset[] | undefined;
  /** Reversible inputs. */
  readonly changes: readonly WorkbookCellChange[];
  /** All targets, including commands with no resulting change. */
  readonly ranges: readonly WorkbookRange[];
  /** Expanded write scopes for structural edits and relocated references. */
  readonly writeRanges?: readonly WorkbookRange[] | undefined;
  /** Planned positional changes in operation order. */
  readonly positionEdits?: readonly WorkbookPositionEdit[] | undefined;
  /** Final filter state for the worksheets affected by this batch. */
  readonly filterChanges?: readonly WorkbookFilterChange[] | undefined;
  /** Reversible saved sort criteria for the affected worksheets. */
  readonly sortChanges?: readonly WorkbookWorksheetSortChange[] | undefined;
  /** Final saved view settings for worksheets affected by this batch. */
  readonly viewChanges?: readonly WorkbookWorksheetViewChange[] | undefined;
  /** Reversible worksheet dimension states. */
  readonly dimensionChanges?: readonly WorkbookWorksheetDimensionChange[] | undefined;
  /** Reversible native chart and drawing-order changes. */
  readonly chartChanges?: readonly WorkbookChartChange[] | undefined;
  /** Exact floating picture differences. */
  readonly pictureChanges?: readonly WorkbookPictureChange[] | undefined;
  /** Exact shape and text box differences. */
  readonly shapeChanges?: readonly WorkbookShapeChange[] | undefined;
  /** Reversible generated report layouts and cache changes. */
  readonly pivotChanges?: readonly WorkbookPivotChange[] | undefined;
  /** Native table definition differences in canonical coordinates. */
  readonly structuredTableChanges?: readonly WorkbookStructuredTableChange[] | undefined;
  /** Exact before and after for authored or structurally moved discussions. */
  readonly commentChanges?: readonly WorkbookCommentChange[] | undefined;
  /** Permission captured for a comment command, checked before publication. */
  readonly commentWriteBasis?: WorkbookCommentWriteBasis | undefined;
  /** Reversible merge geometry changes. */
  readonly mergeChanges?: readonly WorkbookMergeChange[] | undefined;
  /** Changed worksheet validation definitions. */
  readonly validationChanges?: readonly WorkbookValidationChange[] | undefined;
  /** Reversible checkbox coverage changes. */
  readonly checkboxChanges?: readonly WorkbookCheckboxChange[] | undefined;
  /** Validated before and after rule lists. */
  readonly conditionalFormatChanges?: readonly WorkbookConditionalFormatChange[] | undefined;
  /** Scope and counters for the workbook cleanup operations. */
  readonly cleanupEffects?: readonly WorkbookDataCleanupEffect[] | undefined;
  /** Actual source and output ranges of split and combine operations. */
  readonly tableAssemblyEffects?: readonly WorkbookTableAssemblyEffect[] | undefined;
  /** Reversible directory delta with detached before and after positions. */
  readonly worksheetDelta?: WorkbookWorksheetDelta | undefined;
  /** Most privileged command effect. */
  readonly risk: "write" | "policy";
}

/** Ordered worksheet identities and the request's externally visible actions. */
export interface WorkbookWorksheetDelta {
  /** Directory before the change. */
  readonly before: readonly WorkbookWorksheetIdentity[];
  /** Directory afterwards. */
  readonly after: readonly WorkbookWorksheetIdentity[];
  /** Changes used for reviews, receipts and viewport updates. */
  readonly changes: readonly WorkbookWorksheetChange[];
}

/** Read-only authority used to produce a draft without mutating the published revision. */
export interface WorkbookDraftSource {
  /** Normal font metric for fixed-size picture edits, when the host measures the grid. */
  readonly drawingDigitWidth?: number | undefined;
  /** Original training and write bands for replacing a dragged example fill. */
  readonly patternFillBands?: WorkbookPatternFillBands | undefined;
  /** @returns Saved merge configurations installed with the source checkpoint. */
  tableMergeRecipes(): readonly WorkbookMergeRecipe[];
  /** @returns Calculation options at the original draft basis. */
  calculationSettings(): WorkbookCalculationSettings;
  /** @returns Whether the formula results available to the planner await manual recalculation. */
  calculationPending(): boolean;
  /** @returns Original source directory and caches for this draft. */
  externalLinks(): readonly WorkbookExternalLink[];
  /** @param matches - Link predicate. @returns Anchors of matching committed links. */
  hyperlinkAddresses(matches: (link: WorkbookHyperlink) => boolean): Iterable<WorkbookAddress>;
  /** @returns Committed name catalog for a draft. */
  definedNames(): readonly WorkbookDefinedName[];
  /** Excel date epoch used by the draft. */
  readonly dateSystem: "1900" | "1904";
  /** @param id - Resource identity. @returns The committed image, when registered. */
  imageAsset(id: string): WorkbookRasterAsset | undefined;
  /** @param sheetId - Worksheet owner. @returns Its published rules, or empty for a new worksheet. */
  dataValidations(sheetId: string): readonly WorkbookValidationRule[];
  /** @param sheetId - Target worksheet. @returns Published checkbox coverage at the draft basis. */
  checkboxRanges(sheetId: string): readonly WorkbookRange[];
  /** @param sheetId - Rule owner. @returns The current conditional style rules. */
  conditionalFormats(sheetId: string): readonly WorkbookConditionalFormat[];
  /** @param sheetId - Formula rule owner. @param rule - Current formula and geometry. @returns Matches for the same calculated rule. */
  conditionalMatches(sheetId: string, rule: WorkbookConditionalFormat): WorkbookConditionalPreviewMatches | undefined;
  /** @param sheetId - Source worksheet. @param rule - Definition at the requested checkpoint. @param formula - Authored threshold.
   * @returns Scalar threshold when this expression and its anchor have already been calculated. */
  conditionalThreshold(sheetId: string, rule: WorkbookConditionalFormat, formula: string): number | null | undefined;
  /** Source diagnostic when a worksheet directory edit cannot be preserved. */
  readonly worksheetRestriction?: string | undefined;
  /** @returns Current directory identities without the worksheet data. */
  worksheetList(): readonly WorkbookWorksheetIdentity[];
  /** @param sheetId - Proposed identity. @returns Whether it was ever allocated in this workbook. */
  hasWorksheetId(sheetId: string): boolean;
  /** @param sheetId - Worksheet to change. @returns The host's structural restriction, when present. */
  axisRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Worksheet to edit. @returns Structural compatibility restriction for local shifts. */
  cellShiftRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Source sheet to sort. @returns Reason its original cell data cannot be moved. */
  sortRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Source sheet to freeze. @returns Reason its original pane view cannot be replaced. */
  freezeRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Source worksheet to print. @returns Reason its original print layout cannot be replaced. */
  printLayoutRestriction(sheetId: string): string | undefined;
  /** @param sheetId - Worksheet in this edit. @returns Committed view or default for a new worksheet. */
  worksheetView(sheetId: string): WorkbookWorksheetView;
  /** @param sheetId - Worksheet in this edit. @returns Its dimension overlays or the empty layout. */
  worksheetDimensions(sheetId: string): WorkbookWorksheetDimensions;
  /** @returns Committed chart definitions, independent of their data projections. */
  charts(): readonly WorkbookChart[];
  /** @returns Current editable floating pictures. */
  pictures(): readonly WorkbookFloatingPicture[];
  /** @returns Current editable shapes and text boxes. */
  shapes(): readonly WorkbookFloatingShape[];
  /** @returns PivotTable catalog from the published revision. */
  pivotTables(): readonly WorkbookPivotTable[];
  /** @returns Mutable-in-transactions native table definitions from the published revision. */
  structuredTables(): readonly WorkbookStructuredTable[];
  /** @returns Current committed discussions. */
  commentThreads(): readonly WorkbookCommentThread[];
  /** @returns The current authenticated author and moderation grant. */
  commentActor(): WorkbookCommentActor | null;
  /** @param sheetId - Worksheet owner. @returns The committed merge geometry index for this sheet. */
  mergeIndex(sheetId: string): ReturnType<typeof indexWorkbookMerges>;
  /** @param id - Drawing identity. @returns Whether a current or retired drawing already owns it. */
  hasDrawingId(id: string): boolean;
  /** @param sheetId - Stable identity. @returns Name used by formula qualifiers. */
  sheetName(sheetId: string): string;
  /** @param address - Worksheet location. @returns Published input. */
  read(address: WorkbookAddress): WorkbookCell | null;
  /** @param range - Validated search rectangle. @returns Sparse published inputs in the rectangle. */
  inputsInRange(range: WorkbookRange): Iterable<WorkbookStoredCell>;
  /** @param address - Worksheet cell. @returns Its committed hyperlink. */
  readHyperlink(address: WorkbookAddress): WorkbookHyperlink | null;
  /** @param address - Workbook cell. @returns Calculated value from the current committed revision. */
  result(address: WorkbookAddress): WorkbookCellResult;
  /** @param result - Resolved value or error. @param pattern - Number format from the same draft.
   * @returns Text computed by the workbook display formatter, when available. */
  formatResult(result: WorkbookCellResult, pattern: string | undefined): string | undefined;
  /** @param value - Authored number. @param pattern - Base number format. @returns Its displayed precision, when supported. */
  roundDisplayedNumber?(value: number, pattern: string | undefined): number;
  /** @param address - Workbook cell. @returns Coverage in the same calculation checkpoint as result(). */
  formulaSpillAt(address: WorkbookAddress): WorkbookFormulaSpill | undefined;
  /** @returns Sparse published array coverage used to check complete copied ranges. */
  formulaSpills(): readonly WorkbookFormulaSpill[];
  /** @param sheetId - Worksheet to inspect. @returns Its original filter, or null for a new sheet. */
  autoFilter(sheetId: string): WorkbookAutoFilter | null;
  /** @param sheetId - Worksheet to inspect. @returns Original criteria, or null for a new sheet. */
  sorts(sheetId: string): WorkbookWorksheetSorts | null;
  /** @param address - Worksheet location. @returns Authored format override. */
  readFormat(address: WorkbookAddress): WorkbookCellFormat | null;
  /** @returns Sparse authored checkpoint for commands that change the coordinate space. */
  snapshot(): WorkbookSnapshot;
  /** @returns The source presentation already mapped to the published revision. */
  appearance(): WorkbookAppearance | undefined;
  /** @param ranges - Locations affected by this draft. */
  authorize(ranges: readonly WorkbookRange[]): void;
  /** @param formula - Source Excel formula. @param rows - Number of rows to translate.
   * @param columns - Number of columns to translate. @returns Formula for the destination cell. */
  translate(formula: string, rows: number, columns: number): string;
  /** @param edit - Formula and axis change. @returns Revised formula. */
  rewriteAxisReferences(edit: WorkbookAxisFormulaEdit): string;
  /** @param edit - Formula and moved bands. @returns Revised formula. */
  rewriteAxisMoveReferences(edit: WorkbookAxisMoveFormulaEdit): string;
  /** @param edit - Formula and regional change. @returns Revised formula. */
  rewriteCellShiftReferences(edit: WorkbookCellShiftFormulaEdit): string;
  /** @param edit - Formula and moved block. @returns Reference-preserving expression. */
  rewriteCellMoveReferences(edit: import("../structure/types").WorkbookCellMoveFormulaEdit): string;
  /** @param formula - Authored formula. @param edit - Directory change.
   * @returns Formula mapped to the staged directory. */
  rewriteWorksheetReferences(formula: string, edit: WorkbookWorksheetFormulaChange): string;
}

/** Input and independent format at one position in an isolated command draft. */
export interface WorkbookDraftCell {
  /** Current position, independent of the base revision. */
  readonly address: WorkbookAddress;
  /** Authored input, where null clears the location. */
  readonly input: WorkbookCell | null;
  /** Authored hyperlink, independent of the input. */
  readonly hyperlink: WorkbookHyperlink | null;
  /** Explicit format, where null returns to the current source appearance. */
  readonly format: WorkbookCellFormat | null;
}

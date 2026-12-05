import type { CommandDescriptor } from "@quirekit/extension-authoring";
import type { Static, TSchema } from "typebox";
import type { WorkbookCell, WorkbookRange } from "../model/types";
import type { WorkbookHyperlink } from "../presentation/hyperlink/types";
import type { WorkbookRasterAsset } from "../presentation/image/types";
import type { WorkbookCellFormat, WorkbookRangeBorderOptions } from "../presentation/types";
import type { WorkbookAxisCopySource, WorkbookAxisSplice, WorkbookCellShift, WorkbookWorksheetAction } from "../structure/types";
import type { WorkbookDataCleanupAction } from "../data/cleanup/types";
import type { WorkbookReplaceOptions } from "../data/search/types";
import type { WorkbookFillOptions } from "../data/fill/types";
import type { WorkbookDefineNameOptions } from "../formula/names/types";
import type { WorkbookCalculationSettings } from "../formula/settings/types";
import type { WorkbookExternalLinkEdit } from "../formula/external-links/types";
import type { WorkbookTableAssemblyAction } from "../data/assembly/types";
import type { WorkbookDuplicateReportOptions } from "../data/duplicate-frequency/types";
import type { WorkbookConditionalFormatAction } from "../presentation/conditional/types";
import type { WorkbookSortAction } from "../data/sort/types";
import type { WorkbookColumnSortOptions, WorkbookFilterAction, WorkbookSortOptions } from "../data/types";
import type { WorkbookNamedViewAction } from "../presentation/view/named/types";
import type { WorkbookWorksheetViewPatch } from "../presentation/view/types";
import type { WorkbookWorksheetPrintPatch } from "../presentation/print/types";
import type { WorkbookPictureAction } from "../presentation/drawing/types";
import type { WorkbookDrawingGroupEdit } from "../presentation/drawing/group/types";
import type { WorkbookDrawingTransfer } from "../presentation/drawing/transfer/types";
import type { WorkbookDrawingLayerEdit } from "../presentation/drawing/types";
import type { WorkbookShapeAction } from "../presentation/shape/types";
import type { WorkbookChartAction } from "../presentation/chart/types";
import type { WorkbookPivotAction } from "../data/pivot/types";
import type { WorkbookCalculatedTableColumnOptions, WorkbookStructuredTableOptions, WorkbookTableTotalsOptions } from "../data/structured-table/types";
import type { WorkbookCommentAction } from "../comments/types";
import type { WorkbookValidationDefinition } from "../data/validation/types";
import type { WorkbookMergeAction } from "../presentation/merge/types";
import type { WorkbookOutlineAction } from "../presentation/outline/types";
import type { WorkbookDimensionAxis, WorkbookDimensionPatch } from "../presentation/dimensions/types";
import type { WorkbookPasteOptions } from "./cell/types";
import type { WorkbookTableStyleOptions } from "../presentation/table-style/types";

/** Transaction-local access for commands affecting the whole workbook. */
export interface WorkbookWholeCommandContext {
  /** @param settings - Workbook calculation options to merge with the staged settings. */
  setCalculationSettings(settings: Partial<WorkbookCalculationSettings>): void;
  /** @param edit - Source cache and binding supplied by the authorized workbook host. */
  setExternalWorkbookLink(edit: WorkbookExternalLinkEdit): void;
  /** @param sheetId - Worksheet to calculate, or undefined for the whole workbook. */
  recalculate(sheetId?: string): void;
  /** @param assetId - Shared background image, or undefined to remove all backgrounds. */
  setWorkbookBackground(assetId: string | undefined): void;
  /** @param resources - Local raster resources supplied with this batch. */
  includeImageAssets(resources: readonly WorkbookRasterAsset[]): void;
}

/** Transaction-local access granted to a range command. */
export interface WorkbookCommandContext extends WorkbookWholeCommandContext {
  /** @param source - Original block to move into the command's destination. */
  moveCells(source: WorkbookRange): void;
  /** The validated worksheet rectangle supplied as the command target. */
  readonly target: WorkbookRange;
  /** @param row - Zero-based row in the target. @param column - Zero-based column. @returns The draft input or blank. */
  get(row: number, column: number): WorkbookCell | null;
  /** @param row - Zero-based row in the target. @param column - Zero-based column. @param input - New input, or null to clear.
   * @param hyperlink - When provided, the replacement link or null to clear just the link. */
  set(row: number, column: number, input: WorkbookCell | null, hyperlink?: WorkbookHyperlink | null): void;
  /** @param row - Row in the target. @param column - Column in the target. @param hyperlink - Link or null to remove.
   * @param text - Optional replacement label to write as the cell value. */
  setHyperlink(row: number, column: number, hyperlink: WorkbookHyperlink | null, text?: string): void;
  /** @param row - Zero-based row in the target. @param column - Zero-based column. @param patch - Fields to update. */
  format(row: number, column: number, patch: WorkbookCellFormat): void;
  /** @param options - Exact edges to format within the command's rectangle. */
  rangeBorders(options: WorkbookRangeBorderOptions): void;
  /** @param options - Clipboard matrix, format patches and destination mapping. */
  paste(options: WorkbookPasteOptions): void;
  /** @param options - Fill direction, sample length and transfer mode within the target. */
  fill(options: WorkbookFillOptions): void;
  /** @param options - Preset and table styling rules for the visible rows of the target. */
  tableStyle(options: WorkbookTableStyleOptions): void;
  /** @param delta - More or fewer display digits in each numeric format. */
  adjustDecimals(delta: -1 | 1): void;
  /** @param options - Match criteria and replacement text for sparse authored inputs. */
  replaceMatchingCells(options: WorkbookReplaceOptions): void;
  /** @param options - Workbook or worksheet name and target. */
  defineName(options: WorkbookDefineNameOptions): void;
  /** @param id - Existing definition identity. */
  removeName(id: string): void;
  /** @param axis - Axis selected by the range. @param kind - Insert or delete.
   * @param position - Whether an insertion is before or after the selected span. */
  spliceAxis(axis: WorkbookAxisSplice["axis"], kind: WorkbookAxisSplice["kind"], position: "before" | "after"): void;
  /** @param axis - Direction of the complete source bands. @param destination - Zero-based first result position.
   * @param replace - Explicit permission to replace existing destination state. */
  moveAxis(axis: WorkbookAxisSplice["axis"], destination: number, replace: boolean): void;
  /** @param axis - Rows or columns copied from the source. @param source - Range to read before insertion. */
  insertCopiedAxis(axis: WorkbookAxisSplice["axis"], source: WorkbookAxisCopySource): void;
  /** @param direction - Direction in which existing cells in the selected lanes move. */
  shiftCells(direction: WorkbookCellShift["direction"]): void;
  /** @param action - Directory change relative to the target worksheet. */
  editWorksheet(action: WorkbookWorksheetAction): void;
  /** @param action - New or previously saved criteria for the selected rectangle. */
  sort(action: WorkbookSortAction | WorkbookSortOptions | WorkbookColumnSortOptions): void;
  /** @param action - Range filter action on the current worksheet. @param tableId - Native table owner, when present. */
  filter(action: WorkbookFilterAction, tableId?: string): void;
  /** @param patch - Saved view settings for the command's worksheet. */
  setView(patch: WorkbookWorksheetViewPatch): void;
  /** @param action - Creation, update, rename or removal of one named worksheet view. */
  editNamedView(action: WorkbookNamedViewAction): void;
  /** @param patch - Print layout fields to change, or null to clear the saved layout. */
  setPrintLayout(patch: WorkbookWorksheetPrintPatch | null): void;
  /** @param axis - Row or column coordinates in the target. @param patch - Dimensions to change. */
  setDimension(axis: WorkbookDimensionAxis, patch: WorkbookDimensionPatch): void;
  /** @param axis - Affected axis. @param action - Grouping or display action on the target range. */
  editOutline(axis: WorkbookDimensionAxis, action: WorkbookOutlineAction): void;
  /** @param action - Native chart change on the target worksheet. */
  editChart(action: WorkbookChartAction): void;
  /** @param action - Native floating picture change validated against the owner and destination. */
  editPicture(action: WorkbookPictureAction): void;
  /** @param action - Shape edit staged above worksheet cells. */
  editShape(action: WorkbookShapeAction): void;
  /** @param transfer - Source IDs or captured drawing payload to place at the target cell. */
  transferDrawings(transfer: WorkbookDrawingTransfer): void;
  /** @param edit - Layer change in the targeted worksheet, scoped to the affected drawing frames. */
  reorderDrawings(edit: WorkbookDrawingLayerEdit): void;
  /** @param edit - Membership change on the current worksheet's drawing stack. */
  editDrawingGroup(edit: WorkbookDrawingGroupEdit): void;
  /** Stages the native table, cache, and generated result cells as one operation. @param action - PivotTable edit. */
  editPivotTable(action: WorkbookPivotAction): void;
  /** @param options - Name and properties for a native table at the current command target. */
  editStructuredTable(options: WorkbookStructuredTableOptions): void;
  /** @param id - Native table to convert to ordinary cells in place. */
  convertStructuredTable(id: string): void;
  /** @param options - Visibility and column aggregations of the target native table's totals row. */
  editStructuredTableTotals(options: WorkbookTableTotalsOptions): void;
  /** @param options - Formula declarations and overwrite choices in the target table. */
  editStructuredTableCalculatedColumns(options: WorkbookCalculatedTableColumnOptions): void;
  /** @param action - Native discussion mutation at the command's cell target. */
  editComment(action: WorkbookCommentAction): void;
  /** @param action - Merge or split within the command's range. */
  editMerge(action: WorkbookMergeAction): void;
  /** @param definition - Data validation to apply over the target, or null to clear it.
   * @param applyToMatching - Apply to all matching worksheet rules using the target cell as the reference. */
  setDataValidation(definition: WorkbookValidationDefinition | null, applyToMatching?: boolean): void;
  /** @param enabled - Whether the target should show checkboxes.
   * @param initialize - Fill visible blanks when `true`. The `"usedRows"` mode includes hidden data rows. `false` leaves values alone. */
  setCheckboxes(enabled: boolean, initialize: boolean | "usedRows"): void;
  /** @param includeBlank - Whether blank cells covered by the rule are eligible to toggle. */
  toggleCheckboxes(includeBlank?: boolean): void;
  /** @param action - Cleanup on the target, with output scope checked against the proposed writes. */
  cleanup(action: WorkbookDataCleanupAction): void;
  /** @param action - Table transformation with exact destination authorization. */
  assembleTable(action: WorkbookTableAssemblyAction): void;
  /** @param enabled - Refresh the targeted saved result when its sources change. */
  setMergeAutoRefresh(enabled: boolean): void;
  /** @param action - Reversible edit of a conditional style rule. */
  editConditionalFormat(action: WorkbookConditionalFormatAction): void;
  /** @param options - Count the target's repeated values and create a report on an independent worksheet. */
  writeDuplicateReport(options: WorkbookDuplicateReportOptions): void;
  /**
   * @param formula - Formula at the source anchor.
   * @param rows - Row offset.
   * @param columns - Column offset.
   * @returns Formula translated relative to the source.
   */
  translateFormula(formula: string, rows: number, columns: number): string;
}

/** Scope declared by a command in the workbook catalog. */
export type WorkbookCommandScope = "range" | "workbook";

/** The shared command description specialized to workbook operations. */
export interface WorkbookCommandDescriptor
  extends Pick<CommandDescriptor<WorkbookCommandContext, WorkbookCommandScope>, "description" | "target" | "category" | "requires"> {
  /** The JSON Schema used to validate the command parameters. */
  readonly params: TSchema;
  /** Side effect that determines when review is required. */
  readonly risk?: "write" | "policy" | undefined;
  /** Reads calculation results that preceding commands in a private draft may change. */
  readonly readsCalculatedValues?: boolean | undefined;
  /** Requires a host-owned workflow to supply the reviewed result. */
  readonly hostOnly?: boolean | undefined;
}

/** Implementation whose authority is a validated worksheet range. */
export type WorkbookCommand = (context: WorkbookCommandContext, params: unknown) => void;

/** Implementation whose authority is the current workbook. */
export type WorkbookWholeCommand = (context: WorkbookWholeCommandContext, params: unknown) => void;

/** Author-facing command definition. */
export interface WorkbookCommandDefinition<Params extends TSchema> extends WorkbookCommandDescriptor {
  /** Worksheet range, also used when the declaration omits the scope. */
  readonly target?: "range" | undefined;
  /** Concrete schema used to infer the command parameter type. */
  readonly params: Params;
  /** Executes against a draft. @param context - Write authority. @param params - Validated options. */
  run(context: WorkbookCommandContext, params: Static<Params>): void;
}

/** Author-facing definition for an operation on the current workbook. */
export interface WorkbookWholeCommandDefinition<Params extends TSchema> extends WorkbookCommandDescriptor {
  /** Bind the operation to the current workbook. */
  readonly target: "workbook";
  /** Concrete schema used to infer the command parameter type. */
  readonly params: Params;
  /** @param context - Whole-workbook draft. @param params - Validated options. */
  run(context: WorkbookWholeCommandContext, params: Static<Params>): void;
}

/** A worksheet rectangle or the current workbook. */
export type WorkbookCommandTarget = WorkbookRange | "workbook";

/** JSON data for one invocation of a registered command. */
export interface WorkbookCommandCall<Target extends WorkbookCommandTarget = WorkbookRange> {
  /** Name of the mounted command. */
  readonly name: string;
  /** Target selected by the command's declared scope. */
  readonly target: Target;
  /** Options validated against the installed command. */
  readonly params: unknown;
}

/** Model-independent help entry for the currently mounted command. */
export interface WorkbookCommandInfo {
  /** Name of the mounted command. */
  readonly name: string;
  /** Description of its effect and applicable use. */
  readonly description: string;
  /** Parameter schema. */
  readonly params: TSchema;
  /** Scope accepted by the workbook. */
  readonly target: WorkbookCommandScope;
  /** Optional catalog group. */
  readonly category?: string | undefined;
  /** Side effect checked by the host's policy. */
  readonly risk: "write" | "policy";
  /** Requires a calculation checkpoint when earlier commands share the batch. */
  readonly readsCalculatedValues?: boolean | undefined;
  /** Available to the workbook host with resolved resources and review. */
  readonly hostOnly?: boolean | undefined;
}

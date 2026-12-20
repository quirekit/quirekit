import type { WorkbookDashboard, WorkbookDashboardEdit } from "../presentation/dashboard/types";
import type { WorkbookReconciliationRule } from "../data/assembly/reconciliation/types";
import type { WorkbookRange } from "../model/types";
import type { WorkbookAxisAppearance, WorkbookColumnAppearance } from "../presentation/types";

/** Source range supplied by a command that opens space for copied rows or columns. */
export interface WorkbookAxisCopySource {
  /** Stable source sheet identity. The destination sheet is the default. */
  readonly sheetId?: string | undefined;
  /** A1 rectangle or whole-axis address selecting the copied positions. */
  readonly range: string;
}

/** Retained native style records for an insertion, in its output coordinates. */
export interface WorkbookAxisCopyLayout {
  /** Explicit native style indices, including styled cells without inputs. */
  readonly cells: readonly {
    /** Zero-based position in the destination worksheet. */
    readonly row: number;
    /** Zero-based position in the destination worksheet. */
    readonly column: number;
    /** Index in the retained workbook's style table. */
    readonly style: number;
  }[];
  /** Sparse native row records for a row insertion. */
  readonly rows?: readonly {
    /** Zero-based output row. */
    readonly index: number;
    /** Retained height, visibility and row style. */
    readonly appearance: WorkbookAxisAppearance;
  }[];
  /** Disjoint or ordered native column records for a column insertion. */
  readonly columns?: readonly WorkbookColumnAppearance[];
}

/** Provenance and detached retained layout for an insertion of copied positions. */
export interface WorkbookAxisCopy {
  /** Original worksheet identity, kept for review after the copy is detached. */
  readonly sheetId: string;
  /** Zero-based start of the source before this insertion. */
  readonly index: number;
  /** Native file styles actually carried into the destination. */
  readonly layout?: WorkbookAxisCopyLayout | undefined;
}

/** A structural edit in the coordinate space that immediately precedes it. */
export interface WorkbookAxisSplice {
  /** Worksheet identity before and after the operation. */
  readonly sheetId: string;
  /** Axis being spliced. */
  readonly axis: "row" | "column";
  /** Whether to open a gap or remove existing positions. */
  readonly kind: "insert" | "delete";
  /** Zero-based first inserted or removed position. */
  readonly index: number;
  /** Number of consecutive rows or columns. */
  readonly count: number;
  /** Present on an insertion that also installs a detached copy of the source layout. */
  readonly copy?: WorkbookAxisCopy | undefined;
}

/** Relocation of a complete, contiguous run of rows or columns within one worksheet. */
export interface WorkbookAxisMove {
  /** Worksheet of both spans. */
  readonly sheetId: string;
  /** Axis whose complete lanes move. */
  readonly axis: WorkbookAxisSplice["axis"];
  /** Distinguishes replacement from insert and delete. */
  readonly kind: "move";
  /** First zero-based source position. */
  readonly index: number;
  /** Length of the source and destination spans. */
  readonly count: number;
  /** First zero-based position after the move. */
  readonly destination: number;
}

/** The selected rectangle and direction of an insertion or deletion within its lanes. */
export interface WorkbookCellShift extends WorkbookRange {
  /** Insertion opens space down or right. Deletion closes space up or left. */
  readonly direction: "down" | "right" | "up" | "left";
  /** Native table with a totals row attached to or removed from its data body. */
  readonly totalsTableId?: string | undefined;
}

/** Permutation of the cell segments inside a rectangle. Row measurements stay at their positions. */
export interface WorkbookRowOrder extends WorkbookRange {
  /** Omitted in the original row-order format. */
  readonly axis?: undefined;
  /** Distinguishes data compaction from ordinary sorts in previews and receipts. */
  readonly purpose?: "deduplicate" | undefined;
  /** Destination row for each source row, indexed relative to the first row of the rectangle. */
  readonly destinations: readonly number[];
}

/** Permutation of column records within a rectangle, with column measurements left in place. */
export interface WorkbookColumnOrder extends WorkbookRange {
  /** Column rather than row positions are permuted. */
  readonly axis: "column";
  /** Column orders only sort existing records. */
  readonly purpose?: undefined;
  /** Destination column for each source column, indexed relative to the rectangle's left edge. */
  readonly destinations: readonly number[];
}

/** Reordering existing cell segments without splicing a worksheet axis. */
export type WorkbookRangeOrder = WorkbookRowOrder | WorkbookColumnOrder;

/** Position changes expressed in the coordinate space immediately before each operation. */
export type WorkbookPositionEdit = WorkbookAxisSplice | WorkbookRangeOrder | WorkbookCellShift | WorkbookAxisMove;

/** Source-relative position history compatible with previously saved axis-only checkpoints. */
export interface WorkbookPositionLog {
  /** Legacy axis-only history and its projection for consumers that only need axis edits. */
  readonly axisSplices?: readonly WorkbookAxisSplice[] | undefined;
  /** Ordered history when regional position changes are present. */
  readonly positionEdits?: readonly WorkbookPositionEdit[] | undefined;
}

/** Inclusive interval within one worksheet axis. */
export interface WorkbookAxisSpan {
  /** First zero-based position. */
  readonly first: number;
  /** Last zero-based position. */
  readonly last: number;
}

/** Formula text and the two identities used to resolve local and qualified references. */
export interface WorkbookAxisFormulaEdit {
  /** Original authored formula. */
  readonly formula: string;
  /** Worksheet that owns the formula. */
  readonly ownerName: string;
  /** Worksheet whose axis changes. */
  readonly editedName: string;
  /** Structural operation expressed in the coordinates the formula currently references. */
  readonly splice: WorkbookAxisSplice;
}

/** Formula text and coordinate scope of a proposed local cell shift. */
export interface WorkbookCellShiftFormulaEdit {
  /** Original authored formula. */
  readonly formula: string;
  /** Worksheet that owns the formula. */
  readonly ownerName: string;
  /** Name of the worksheet whose cells move. */
  readonly editedName: string;
  /** Physical position change inside that worksheet. */
  readonly shift: WorkbookCellShift;
}

/** Authored formula and reference resolution during a whole-axis move. */
export interface WorkbookAxisMoveFormulaEdit extends Pick<WorkbookAxisFormulaEdit, "formula" | "ownerName" | "editedName"> {
  /** The source and destination in the original worksheet coordinate space. */
  readonly move: WorkbookAxisMove;
}

/** Formula reference mapping when a selected block moves in or between worksheets. */
export interface WorkbookCellMoveFormulaEdit {
  /** Formula before relocation. */
  readonly formula: string;
  /** Worksheet that owned the formula before the move. */
  readonly ownerName: string;
  /** Worksheet where the result will calculate. */
  readonly nextOwnerName: string;
  /** Source worksheet name. */
  readonly fromName: string;
  /** Destination worksheet name. */
  readonly toName: string;
  /** Original block of cells. */
  readonly from: WorkbookRange;
  /** Same-sized destination block. */
  readonly to: WorkbookRange;
  /** Called for each source-sheet cell reference before testing containment, including relative rule inputs.
   * @param first - Authored A1 endpoint with its absolute markers.
   * @param second - Other endpoint of a range, if present.
   * @returns Whether to relocate this reference when contained in the moved block. */
  readonly includeReference?: ((first: string, second?: string) => boolean) | undefined;
}

/** Source layout inherited by a copy, isolated from future edits to the original. */
export interface WorkbookWorksheetOrigin extends WorkbookPositionLog {
  /** Identity of the worksheet in the retained source workbook. */
  readonly sheetId: string;
}

/** Visibility stored in the workbook independently of access permissions. */
export type WorkbookWorksheetVisibility = "visible" | "hidden" | "veryHidden";

/** Stable worksheet identity and directory metadata. */
export interface WorkbookWorksheetIdentity {
  /** Identity used by commands independently of name and position. */
  readonly id: string;
  /** Excel display name and formula qualifier. */
  readonly name: string;
  /** Native sheet visibility. Omission means visible. */
  readonly visibility?: WorkbookWorksheetVisibility | undefined;
  /** Opaque sRGB color of the worksheet tab. Omission uses the default appearance. */
  readonly tabColor?: string | undefined;
  /** Optional data-linked dashboard presented in place of the grid. */
  readonly dashboard?: WorkbookDashboard | undefined;
  /** Saved matching rule on a generated reconciliation report. */
  readonly reconciliationRule?: WorkbookReconciliationRule | undefined;
  /** Retained source layout used by copies of imported worksheets. */
  readonly origin?: WorkbookWorksheetOrigin | undefined;
}

/** One worksheet's position and display state in the complete directory. */
export interface WorkbookWorksheetLocation {
  /** Visible Excel name. */
  readonly name: string;
  /** Zero-based order at this operation. */
  readonly index: number;
  /** Dashboard definition at this operation, when present. */
  readonly dashboard?: WorkbookDashboard | undefined;
  /** Approved rule retained with the report across directory edits. */
  readonly reconciliationRule?: WorkbookReconciliationRule | undefined;
  /** Native visibility at this operation. Omission means visible. */
  readonly visibility?: WorkbookWorksheetVisibility | undefined;
  /** Opaque sRGB color of the tab at this operation. */
  readonly tabColor?: string | undefined;
}

/** Reversible directory action with no cell contents. */
export interface WorkbookWorksheetChange {
  /** Stable worksheet identity throughout this action. */
  readonly sheetId: string;
  /** Original worksheet used to create a duplicate, when applicable. */
  readonly sourceSheetId?: string | undefined;
  /** Previous directory entry, or null for an added worksheet. */
  readonly before: WorkbookWorksheetLocation | null;
  /** Next directory entry, or null for a removed worksheet. */
  readonly after: WorkbookWorksheetLocation | null;
}

/** Validated worksheet operation on an existing target sheet or insertion anchor. */
export type WorkbookWorksheetAction =
  | { readonly kind: "insert"; readonly name?: string | undefined; readonly newSheetId?: string | undefined; readonly dashboard?: WorkbookDashboard;
    readonly reconciliationRule?: WorkbookReconciliationRule | undefined }
  | { readonly kind: "duplicate"; readonly name?: string | undefined; readonly newSheetId?: string | undefined }
  | { readonly kind: "dashboard"; readonly edit: WorkbookDashboardEdit }
  | { readonly kind: "rename"; readonly name: string }
  | { readonly kind: "move"; readonly position: number }
  | { readonly kind: "visibility"; readonly visibility: "visible" | "hidden" }
  | { readonly kind: "tabColor"; readonly color: string | null }
  | { readonly kind: "delete" };

/** Formula mapping required when the sheet directory changes. */
export type WorkbookWorksheetFormulaChange =
  | { readonly kind: "rename"; readonly from: string; readonly to: string }
  | { readonly kind: "delete"; readonly from: string }
  | { readonly kind: "order" };

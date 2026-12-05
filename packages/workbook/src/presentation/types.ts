import type { WorkbookRange } from "../model/types";
import type { WorkbookConditionalPreviewRule } from "./conditional/types";
import type { WorkbookSourceTable, WorkbookTableStyleElements } from "./table/styles/types";

/** One visible edge in a file's shared cell format. */
export interface WorkbookCellBorder {
  /** Weight and stroke pattern retained from the source format. */
  readonly stroke: "hair" | "thin" | "medium" | "thick" | "dotted" | "dashed" | "dashDot" | "dashDotDot"
    | "mediumDashed" | "mediumDashDot" | "mediumDashDotDot" | "slantDashDot" | "double";
  /** Resolved opaque sRGB color. */
  readonly color: string;
}

/** Resolved display properties independent of the spreadsheet renderer. */
export interface WorkbookCellAppearance {
  /** Authored font family. */
  readonly fontFamily?: string | undefined;
  /** Font size in points. */
  readonly fontSize?: number | undefined;
  /** Authored weight. */
  readonly bold?: boolean | undefined;
  /** Authored italic state. */
  readonly italic?: boolean | undefined;
  /** Authored underline state. */
  readonly underline?: boolean | undefined;
  /** Authored strike-through state. */
  readonly strike?: boolean | undefined;
  /** Opaque sRGB foreground. */
  readonly color?: string | undefined;
  /** Opaque sRGB solid fill. */
  readonly background?: string | undefined;
  /** Horizontal alignment. */
  readonly horizontal?: "left" | "center" | "right" | "justify" | "distributed" | "centerContinuous" | "fill" | undefined;
  /** Vertical alignment. */
  readonly vertical?: "top" | "center" | "bottom" | "justify" | "distributed" | undefined;
  /** Native indentation levels inside the aligned cell edge. */
  readonly indent?: number | undefined;
  /** Whether long text wraps. */
  readonly wrap?: boolean | undefined;
  /** Whether a single display line reduces its font size to fit the current width. */
  readonly shrinkToFit?: boolean | undefined;
  /** Edges with visible strokes. */
  readonly borders?: Partial<Record<"top" | "right" | "bottom" | "left", WorkbookCellBorder>> | undefined;
  /** Custom Excel display format, independent of the authored cell value. */
  readonly numberFormat?: string | undefined;
}

/** Direct font and fill properties with their workbook defaults applied. */
export interface WorkbookCellFont {
  /** Font family used for an ordinary cell. */
  readonly fontFamily: string;
  /** Font size in points. */
  readonly fontSize: number;
  /** Whether text is bold. */
  readonly bold: boolean;
  /** Whether text is italic. */
  readonly italic: boolean;
  /** Whether text is underlined. */
  readonly underline: boolean;
  /** Whether text is struck through. */
  readonly strike: boolean;
  /** Explicit text color. Null means automatic. */
  readonly color: string | null;
  /** Solid background. Null means no fill. */
  readonly background: string | null;
}

/** The common value of each property, with undefined for mixed values. */
export type WorkbookSelectionFont = { readonly [Field in keyof WorkbookCellFont]: WorkbookCellFont[Field] | undefined };

/** Effective alignment of the cells addressed by a selection, reported independently by direction. */
export interface WorkbookSelectionAlignment {
  /** Horizontal alignment, including the value-type-dependent default. */
  readonly horizontal: NonNullable<WorkbookCellAppearance["horizontal"]> | "general" | "mixed";
  /** Vertical alignment, with bottom as the worksheet default. */
  readonly vertical: NonNullable<WorkbookCellAppearance["vertical"]> | "mixed";
  /** Common indentation level of all affected cells, or mixed levels. */
  readonly indent: number | "mixed";
}

/** One edge inside the cell's four-sided format. */
export type WorkbookBorderSide = "top" | "right" | "bottom" | "left";

/** Which boundaries to edit within a selected rectangle. */
export type WorkbookRangeBorderPlacement = WorkbookBorderSide | "all" | "inside" | "outside";

/** Range border edit in the workbook's native cell style units. */
export interface WorkbookRangeBorderOptions {
  /** Boundary arrangement relative to the containing rectangle. */
  readonly placement: WorkbookRangeBorderPlacement;
  /** Style for the selected edges. Null clears those edges. */
  readonly border: WorkbookCellBorder | null;
}

/** Explicit formatting properties, preserving the source for omitted fields. */
export type WorkbookCellFormat = Omit<WorkbookCellAppearance, "color" | "background" | "horizontal" | "borders"> & {
  /** Opaque text color, or automatic color. */
  readonly color?: string | null | undefined;
  /** Opaque solid fill, or no fill. */
  readonly background?: string | null | undefined;
  /** Explicit alignment, or general alignment determined by the input type. */
  readonly horizontal?: WorkbookCellAppearance["horizontal"] | null;
  /** Overrides by edge, with null removing a stroke. A null object removes all four edges. */
  readonly borders?: Readonly<Partial<Record<WorkbookBorderSide, WorkbookCellBorder | null>>> | null | undefined;
};

/** An explicit style on a cell with or without an input. */
export interface WorkbookStoredFormat {
  /** Zero-based row. */
  readonly row: number;
  /** Zero-based column. */
  readonly column: number;
  /** Persisted overrides relative to the source workbook. */
  readonly format: WorkbookCellFormat;
}

/** Reversible change to the authoritative cell format. */
export interface WorkbookCellFormatChange {
  /** Previous overrides, or the original source style. */
  readonly before: WorkbookCellFormat | null;
  /** New overrides, or the original source style. */
  readonly after: WorkbookCellFormat | null;
}

/** Display defaults for one row or an ordered span of columns. */
export interface WorkbookAxisAppearance {
  /** Row height in CSS pixels, or column width in normal-style maximum digit units. */
  readonly size?: number | undefined;
  /** For a row with a retained height, whether its content can grow the height. */
  readonly autoHeight?: true | undefined;
  /** Whether the source explicitly hides this axis entry. */
  readonly hidden?: boolean | undefined;
  /** Optional index in the workbook's shared styles. */
  readonly style?: number | undefined;
}

/** Inclusive range of columns with a shared source definition. */
export interface WorkbookColumnAppearance extends WorkbookAxisAppearance {
  /** First zero-based column. */
  readonly first: number;
  /** Last zero-based column. */
  readonly last: number;
}

/** Static presentation read from the original file. */
export interface WorkbookSheetAppearance {
  /** Structured tables retained from the source document, in sheet coordinates. */
  readonly tables?: readonly WorkbookSourceTable[] | undefined;
  /** Source-only rules in original precedence order. */
  readonly conditionalPreviews?: readonly WorkbookConditionalPreviewRule[] | undefined;
  /** Default row height in 96-DPI CSS pixels. */
  readonly defaultRowHeight?: number | undefined;
  /** Default column width in normal-style maximum digit units. */
  readonly defaultColumnWidth?: number | undefined;
  /** Visibility of ordinary grid lines in the saved view. */
  readonly showGridlines: boolean;
  /** Formatted or hidden rows by zero-based index. */
  readonly rows: ReadonlyMap<number, WorkbookAxisAppearance>;
  /** Ordered, inclusive spans of source column settings. */
  readonly columns: readonly WorkbookColumnAppearance[];
  /** Explicit style indexes keyed by row and column, including blank cells. */
  readonly cellStyles: Readonly<Record<number, Readonly<Record<number, number>>>>;
  /** Inclusive worksheet rectangles for merged cells. */
  readonly merges: readonly WorkbookRange[];
}

/** Source-file display data kept apart from authored values and transactions. */
export interface WorkbookAppearance {
  /** Standard style for new table objects, resolved in the originating file's theme. */
  readonly newTableStyle?: WorkbookTableStyleElements | undefined;
  /** Named Normal style used by the workbook and column measurement. */
  readonly normal?: WorkbookCellAppearance | undefined;
  /** Resolved cell style table indexed by the source style reference. */
  readonly styles: readonly WorkbookCellAppearance[];
  /** Source style indexes with a fill that does not resolve to an opaque solid color or no fill. */
  readonly unresolvedFillStyles?: ReadonlySet<number> | undefined;
  /** Worksheet settings keyed by stable sheet ID. */
  readonly sheets: ReadonlyMap<string, WorkbookSheetAppearance>;
}

/** A drawing corner expressed independently from the viewport transform. */
export interface WorkbookDrawingPoint {
  /** Zero-based cell row. */
  readonly row: number;
  /** Zero-based cell column. */
  readonly column: number;
  /** Horizontal offset from the cell start in 96-DPI CSS pixels. */
  readonly x: number;
  /** Vertical offset from the cell start in 96-DPI CSS pixels. */
  readonly y: number;
}

/** Rectangle anchored to worksheet layout, measured independently of merges. */
export interface WorkbookDrawingAnchor {
  /** Owning worksheet identity. */
  readonly sheetId: string;
  /** Upper-left cell and its local offset. */
  readonly from: WorkbookDrawingPoint;
  /** Lower-right cell and its local offset. */
  readonly to: WorkbookDrawingPoint;
}

/** Local worksheet data referenced by a drawing such as an imported chart. */
export interface WorkbookDrawingSource {
  /** Meaning of the range within the visual data. */
  readonly role: "categories" | "values" | "x-values";
  /** Exact workbook cells referenced by the drawing. */
  readonly range: WorkbookRange;
}

import type { WorkbookRange, WorkbookTextStyle } from "../../model/types";
import type { WorkbookAxisSpan } from "../../structure/types";

/** Standard paper sizes available for worksheet output. */
export type WorkbookPrintPaper = "a4" | "letter" | "a3" | "a5" | "legal" | "b5";

/** A printed rectangle in zero-based coordinates of the owning worksheet. */
export type WorkbookPrintArea = Omit<WorkbookRange, "sheetId">;

/** Physical margin widths measured in inches. */
export interface WorkbookPrintMargins {
  /** Inset from the left side. */
  readonly left: number;
  /** Inset from the right side. */
  readonly right: number;
  /** Inset from the top. */
  readonly top: number;
  /** Inset from the bottom. */
  readonly bottom: number;
  /** Header inset from the top edge. Defaults to 0.3 inches. */
  readonly header?: number | undefined;
  /** Footer inset from the bottom edge. Defaults to 0.3 inches. */
  readonly footer?: number | undefined;
}

/** Dynamic values available in printable text. */
export type WorkbookPrintTextField = "page" | "pages" | "sheet" | "file" | "date" | "time";

/** Horizontal placement of text in a printed header or footer. */
export type WorkbookPrintTextPosition = "left" | "center" | "right";

/** One printable text section, with optional uniform formatting. */
export interface WorkbookPrintTextSection {
  /** Literal text with optional dynamic field tokens. */
  readonly text: string;
  /** Uniform formatting for this section. */
  readonly style?: WorkbookTextStyle;
}

/** Independently aligned text sections in a header or footer. */
export type WorkbookPrintTextSections = Readonly<Partial<Record<WorkbookPrintTextPosition, WorkbookPrintTextSection>>>;

/** Header and footer used for one page variant. */
export interface WorkbookPrintPageTextVariant {
  /** Text above the worksheet content. */
  readonly header?: WorkbookPrintTextSections;
  /** Text below the worksheet content. */
  readonly footer?: WorkbookPrintTextSections;
}

/** Printed page decorations, with optional first-page and even-page overrides. */
export interface WorkbookPrintPageText extends WorkbookPrintPageTextVariant {
  /** First physical page of this sheet. An empty variant prints it without decorations. */
  readonly first?: WorkbookPrintPageTextVariant;
  /** Even numbered pages. An empty variant prints them without decorations. */
  readonly even?: WorkbookPrintPageTextVariant;
  /** Apply the worksheet's print scale to text. Defaults to true. */
  readonly scaleWithDocument?: boolean;
  /** Align to the sheet's page margins. Defaults to true. */
  readonly alignWithMargins?: boolean;
}

/** Fixed percentage or maximum page counts, with zero leaving an axis unconstrained. */
export type WorkbookPrintScaling =
  | { readonly kind: "percent"; readonly percent: number }
  | { readonly kind: "fit"; readonly width: number; readonly height: number };

/** Persistent page setup consumed by worksheet output and XLSX. */
export interface WorkbookWorksheetPrintLayout {
  /** Independent print ranges in output order. Empty uses the worksheet's occupied area. */
  readonly areas: readonly WorkbookPrintArea[];
  /** Consecutive worksheet rows printed at the top of every page. */
  readonly titleRows?: WorkbookAxisSpan | undefined;
  /** Consecutive worksheet rows printed at the bottom of every page. */
  readonly bottomTitleRows?: WorkbookAxisSpan | undefined;
  /** Consecutive worksheet columns printed at the left side of every page. */
  readonly titleColumns?: WorkbookAxisSpan | undefined;
  /** Zero-based row indices at which to start a new page. */
  readonly rowBreaks?: readonly number[] | undefined;
  /** Zero-based column indices at which to start a new page. */
  readonly columnBreaks?: readonly number[] | undefined;
  /** First printed page number. By default the document's numbering continues. */
  readonly firstPageNumber?: number | undefined;
  /** Optional printed headers and footers. */
  readonly pageText?: WorkbookPrintPageText | undefined;
  /** Physical paper size. */
  readonly paper: WorkbookPrintPaper;
  /** Rotate the paper to landscape when true. */
  readonly landscape: boolean;
  /** Physical page insets. */
  readonly margins: WorkbookPrintMargins;
  /** Center the printed cells and repeated titles between the left and right margins. Defaults to false. */
  readonly horizontalCentered?: boolean | undefined;
  /** Center the printed cells and repeated titles between the top and bottom margins. Defaults to false. */
  readonly verticalCentered?: boolean | undefined;
  /** Ratio or page constraints used before splitting the source. */
  readonly scaling: WorkbookPrintScaling;
  /** Whether the ordinary grid is printed. */
  readonly gridlines: boolean;
  /** Which direction pages advance first. */
  readonly pageOrder: "downThenOver" | "overThenDown";
}

/** Explicitly changed fields of the current worksheet's print layout. */
export type WorkbookWorksheetPrintPatch = Partial<WorkbookWorksheetPrintLayout>;

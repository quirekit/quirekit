import type { WorkbookCapturedDrawing, WorkbookCell, WorkbookCellAppearance, WorkbookCellFormat, WorkbookConditionalFormat, WorkbookRange,
  WorkbookRasterAsset, WorkbookStoredHyperlink } from "@quirekit/workbook";
import type { createGridDrawingClipboard } from "./drawings";
import type { WorkbookGridSelection } from "../types";

/** The active grid area, including the focused cell when supplied by the host. */
export type GridClipboardSelection = Pick<WorkbookGridSelection, "range" | "ranges" | "axis"> & Partial<Pick<WorkbookGridSelection, "cell">>;

/** External cells in display order. A missing field is distinct from an explicit empty string. */
export type GridClipboardFields = readonly (readonly (string | null)[])[];

/** Clipboard content after selecting its native or workbook representation. */
export interface GridClipboardContent {
  /** Typed QuireKit transfer, when present. */
  readonly data: string;
  /** Native text fallback. */
  readonly text: string;
  /** The original HTML fragment, used only for table geometry after checking the internal transfer. */
  readonly html?: string;
  /** Raster bytes for an opted-in regular paste. */
  readonly image?: Blob;
}

/** Native copy representations, with only displayed values available to the public HTML writer. */
export interface GridClipboardWrite {
  /** Private typed envelope or drawing reference. */
  readonly data: string;
  /** Local cut identity available before the browser completes the write. */
  readonly cutToken?: string;
  /** Delimited text for plain text destinations. */
  readonly text: string;
  /** Public cell results in visible row order. Drawing copies omit this matrix. */
  readonly displayed?: readonly (readonly (WorkbookCell | null)[])[];
}

/** A source style palette and the corresponding zero-based indices at each copied cell. */
export interface GridClipboardFormats {
  /** Distinct ordinary cell formats. */
  readonly styles: readonly WorkbookCellFormat[];
  /** Style indices along the copied rows and columns. */
  readonly indexes: readonly (readonly number[])[];
}

/** Source coordinates before filters compact the clipboard or paste transposes it. */
export interface GridClipboardSource {
  /** Absolute source rows in clipboard order. */
  readonly rows: readonly number[];
  /** Original columns when hidden positions interrupt the source. */
  readonly columns?: readonly number[];
  /** Absolute source column of the first field. */
  readonly startColumn: number;
}

/** Transferable conditional rule whose ranges are relative to the copied matrix. */
export type GridClipboardRule = Omit<WorkbookConditionalFormat, "id" | "ranges"> & {
  /** Rectangle coordinates within the filtered clipboard matrix. */
  readonly ranges: readonly Omit<WorkbookRange, "sheetId">[];
};

/** Typed workbook clipboard envelope. Earlier versions lacked formats, source positions and rules. */
export interface GridClipboardPayload {
  /** Original cell inputs, including literal text runs. */
  readonly cells: readonly (readonly (WorkbookCell | null)[])[];
  /** Formula results and literal values captured with the source selection. */
  readonly values?: readonly (readonly (WorkbookCell | null)[])[];
  /** Source calendar for date-formatted numbers, absent from earlier transfers. */
  readonly dateSystem?: "1900" | "1904";
  /** False when at least one formula result was unavailable at copy time. */
  readonly valuesReady?: boolean;
  /** Ordinary style palette. */
  readonly formats?: GridClipboardFormats;
  /** Original positions when copying, absent when cutting. */
  readonly source?: GridClipboardSource;
  /** Supported conditional rules clipped to the matrix. */
  readonly rules?: readonly GridClipboardRule[];
  /** Local media associated with image inputs. */
  readonly imageAssets?: readonly WorkbookRasterAsset[];
  /** Replacement links keyed by matrix offsets. */
  readonly hyperlinks?: readonly WorkbookStoredHyperlink[];
  /** Local link targets are only portable inside their source workbook. */
  readonly workbookId?: string;
  /** Unique local transfer identity, present only for a pending cut. */
  readonly cutToken?: string;
}

/** Current local cut proven by the original typed clipboard representation. */
export interface GridClipboardCut {
  /** Source rectangle, still unchanged until paste succeeds. */
  readonly source: WorkbookRange;
  /** Bytes matched against the live native transfer. */
  readonly data: string;
  /** Workbook revision represented by the captured values. */
  readonly revision: number;
}

/** Read options at the moment the clipboard is populated. */
export interface GridClipboardCapture {
  /** Visible source columns retained in every strip. */
  readonly columns?: readonly number[];
  /** Whether this is a cut, for which formulas keep their existing syntax. */
  readonly cut?: boolean;
  /** Imported Normal defaults shared with the canvas. */
  readonly normal?: WorkbookCellAppearance | undefined;
}

/** Authored content modes invoked through the menu or grid clipboard events. */
export type GridPasteAction = "paste" | "paste-values" | "paste-formulas" | "paste-formats" | "paste-number-formats"
  | "paste-with-rules" | "paste-transpose" | "paste-visible";

/** Physical destination for every logical row of a pasted matrix. */
export interface GridClipboardDestination {
  /** Bounding rectangle that contains each actual write. */
  readonly range: WorkbookRange;
  /** Absolute worksheet columns if there are gaps between visible fields. */
  readonly columns?: readonly number[];
  /** Actual worksheet rows in order, including gaps for hidden rows. */
  readonly rows: readonly number[];
}

/** Drawing adapter behind the grid's single browser clipboard event owner. */
export interface GridDrawingClipboardAccess {
  /** Transfers and pending cut state. */
  readonly transfer: ReturnType<typeof createGridDrawingClipboard>;
  /** @returns Whether the active selection belongs to floating objects. */
  focused(): boolean;
  /** @returns Paste origin when the focused objects have no active cell. */
  nearby(): WorkbookRange | undefined;
}

/** Drawing snapshots captured when the visible selection owns the copy gesture. */
export interface GridDrawingClipboardSelection {
  /** The copied labels, as plain text for other applications. */
  readonly text: string;
  /** Ordered native content in its source coordinates. */
  readonly items: readonly WorkbookCapturedDrawing[];
  /** Original picture resources, retained if their source objects are removed. */
  readonly imageAssets: readonly WorkbookRasterAsset[];
}

/** Copy or pending cut bound to the exact browser clipboard payload. */
export interface GridDrawingTransfer extends GridDrawingClipboardSelection {
  /** Unique native clipboard reference to this transfer. */
  readonly data: string;
  /** Revision captured at the gesture. */
  readonly revision: number;
  /** Whether this gesture requested a deferred move. */
  readonly cut: boolean;
}

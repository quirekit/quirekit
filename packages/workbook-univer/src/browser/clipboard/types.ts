import type { WorkbookCell, WorkbookCellAppearance, WorkbookCellFormat, WorkbookConditionalFormat, WorkbookRange,
  WorkbookRasterAsset, WorkbookStoredHyperlink } from "@quirekit/workbook";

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
  /** Actual worksheet rows in order, including gaps for hidden rows. */
  readonly rows: readonly number[];
}

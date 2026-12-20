import type { ChartPreview } from "@quirekit/chart";
import type { WorkbookAddress, WorkbookAppearance, WorkbookCellResult, WorkbookDrawingAnchor, WorkbookDrawingPicture, WorkbookDrawingSource, WorkbookFloatingShape, WorkbookCellImages, WorkbookSnapshot, WorkbookStoredFormulaResult } from "@quirekit/workbook";
import type { XlsxDrawingGroup } from "./drawing/group/types";

/** Local native chart with no capability to change the source drawing. */
export interface XlsxChart {
  /** Drawing rectangle in the source worksheet's coordinate space. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Source stacking position among the worksheet's native drawings. */
  readonly order?: number;
  /** Local worksheet ranges linked to the native series. */
  readonly sources: readonly WorkbookDrawingSource[];
  /** Static series caches and presentation before measuring the anchor. */
  readonly preview: Omit<ChartPreview, "extent">;
}

/** Rectangular source picture positioned over worksheet cells. */
export interface XlsxFloatingPicture {
  /** Drawing bounds in the source sheet's grid and unscaled CSS pixels. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Source stacking position among the worksheet's native drawings. */
  readonly order: number;
  /** Embedded raster and its visual properties. */
  readonly picture: WorkbookDrawingPicture;
}

/** Controls how the caller observes imported worksheet inputs and saved calculations. */
export interface XlsxOpenOptions {
  /** Opt in only when the host enforces protectedChartSheets on every edit and preserves the native source. */
  readonly protectChartSheets?: boolean;
  /** Opt in only with a row-bounded evaluator. Requires shared cells and a verified independent-row workbook. */
  readonly rowCalculation?: boolean;
  /** Share immutable cells and image assets with the write baseline. The default detaches both. */
  readonly shareCellInputs?: boolean;
  /** @param entry - Native formula result. Its spill values are complete when the file has been opened. */
  readonly onSavedFormulaResult?: ((entry: WorkbookStoredFormulaResult) => void) | undefined;
}

/** Imported local file with its original archive retained for native saves. */
export interface XlsxWorkbookFile {
  /** Cell projection for the workbook session. */
  readonly snapshot: WorkbookSnapshot;
  /** Worksheet dimensions and cell presentation from native file parts. */
  readonly appearance: WorkbookAppearance;
  /** Visible sheet IDs reserved for static charts and their literal inputs. Never writable. */
  readonly protectedChartSheets?: readonly string[];
  /** Native chart previews resolved from local caches or verified protected literals. */
  readonly charts: readonly XlsxChart[];
  /** Embedded picture previews in their original order, when present. */
  readonly pictures?: readonly XlsxFloatingPicture[];
  /** Shape previews from source drawing parts retained without edit authority. */
  readonly shapes?: readonly WorkbookFloatingShape[];
  /** Imported drawing groups with their ordered members and original placement. */
  readonly groups?: readonly XlsxDrawingGroup[];
  /** Original local pictures resolved by worksheet ID, row and column. */
  readonly cellImages: WorkbookCellImages;
  /** Source workbook's active visible worksheet, or its first visible worksheet when the view is missing. */
  readonly initialWorksheetId?: string | undefined;
  /** File features that require opening the original read-only. */
  readonly restrictions: readonly string[];
  /** Worksheet-specific diagnostics for structures requiring dedicated relocation support. */
  readonly axisRestrictions: ReadonlyMap<string, string>;
  /** Per-sheet diagnostics for a local movement that preserves axis layout and pane coordinates. */
  readonly cellShiftRestrictions: ReadonlyMap<string, string>;
  /** Source-sheet diagnostics for moving cell segments within rows. */
  readonly sortRestrictions: ReadonlyMap<string, string>;
  /** Source worksheets with native panes that cannot be replaced. */
  readonly freezeRestrictions: ReadonlyMap<string, string>;
  /** Worksheets whose native print setup is retained in its original form. */
  readonly printLayoutRestrictions: ReadonlyMap<string, string>;
  /** Diagnostic for workbook parts that cannot follow changes to the worksheet directory. */
  readonly worksheetRestriction?: string | undefined;
  /** @returns A detached copy of the input bytes. */
  original(): Uint8Array;
  /** @param snapshot - Current revision. @param options - Optional formula result source. @returns XLSX bytes. */
  write(snapshot: WorkbookSnapshot, options?: XlsxWriteOptions): Uint8Array;
}

/** Optional cache access bound to the exact revision being serialized. */
export interface XlsxWriteOptions {
  /** Check the local reader's capacity before handing a saved revision back to an editing session. */
  readonly checkOpenCapacity?: boolean | undefined;
  /** Width of the widest Normal-font digit in CSS pixels, from hosts with a font measurement context. */
  readonly drawingDigitWidth?: number | undefined;
  /** @param address - Authored formula location. @returns Formula result at the saved revision. */
  readonly result?: ((address: WorkbookAddress) => WorkbookCellResult) | undefined;
}

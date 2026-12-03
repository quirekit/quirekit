import type { retainWorkbookFormulaResults, workbookProgressRules, WorkbookAppearance, WorkbookFormulaSpill,
  WorkbookPositionEdit, WorkbookSheet } from "@quirekit/workbook";
import type { xlsxExternalFormulaCheck } from "../../external-links/formulas";
import type { writeWorkbookCellImages } from "../../image/write";
import type { XlsxDifferentialStyle } from "../../styles/types";
import type { createXlsxStyleWriter } from "../../styles/write";
import type { xlsxTableFiltersBySheet } from "../../table/write";
import type { XlsxWriteOptions } from "../../types";
import type { xlsxNamedHyperlinkLocations } from "../../worksheet/hyperlinks/location";

/** Workbook-scoped resources shared across one pass of native worksheet writes. */
export interface XlsxWorksheetWriteBasis {
  /** Save options including formula value and conditional presentation readers. */
  readonly options: XlsxWriteOptions;
  /** Whether authored inputs and formula results need replacement. */
  readonly writeInputs: boolean;
  /** Target sheet part paths after any directory changes. */
  readonly paths: ReadonlyMap<string, string>;
  /** Imported worksheets before relocation. */
  readonly originals: ReadonlyMap<string, WorkbookSheet>;
  /** Position edits since the archive was opened. */
  readonly positions: readonly WorkbookPositionEdit[];
  /** Appearance after projecting source dimensions and formats through those edits. */
  readonly appearance: WorkbookAppearance | undefined;
  /** Sheets with revised print settings. */
  readonly printChanges: ReadonlySet<string>;
  /** Sheets whose native conditional rules must be replaced. */
  readonly ruleChanges: ReadonlySet<string>;
  /** Progress fields represented by native conditional rules, keyed by sheet. */
  readonly progress: ReadonlyMap<string, ReturnType<typeof workbookProgressRules>>;
  /** Imported arrays whose cached cells may need clearing. */
  readonly oldArrays: ReadonlyMap<string, readonly WorkbookFormulaSpill[]>;
  /** Current arrays whose cached cells may need writing. */
  readonly newArrays: ReadonlyMap<string, readonly WorkbookFormulaSpill[]>;
  /** Filters applied by native tables in the source. */
  readonly priorTableFilters: ReturnType<typeof xlsxTableFiltersBySheet>;
  /** Filters applied by native tables at the saved revision. */
  readonly tableFilters: ReturnType<typeof xlsxTableFiltersBySheet>;
  /** Sheet names used by native links and range sources. */
  readonly names: ReadonlyMap<string, string>;
  /** Current native named hyperlink destinations. */
  readonly namedLocations: ReturnType<typeof xlsxNamedHyperlinkLocations>;
  /** Native named hyperlink destinations at import. */
  readonly oldLocations: ReturnType<typeof xlsxNamedHyperlinkLocations>;
  /** Sheet IDs whose name changed since import. */
  readonly renamedSheets: ReadonlySet<string>;
  /** Lookup for native external cache slots that may be referenced. */
  readonly supportsExternalFormula: ReturnType<typeof xlsxExternalFormulaCheck>;
  /** Shared style writer when a revised sheet requires native styles. */
  readonly styles: ReturnType<typeof createXlsxStyleWriter> | undefined;
  /** Native metadata index resolver for grid image cells. */
  readonly imageIndex: ReturnType<typeof writeWorkbookCellImages>;
  /** Resolves derived spill cells when the current sheet writes its calculated arrays. */
  readonly retainedResultsAt: (sheetId: string) => NonNullable<ReturnType<typeof retainWorkbookFormulaResults>>["spills"]["at"] | undefined;
  /** Registers a differential style needed by a native filter or sort. */
  readonly addFilterStyle: (style: XlsxDifferentialStyle) => number;
}

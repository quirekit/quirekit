import type { WorkbookConditionalFormat, WorkbookConditionalFormulaPreview, WorkbookConditionalPreviewRule, WorkbookRange } from "@quirekit/workbook";
import type { styleColorReader } from "../../styles/color";
import type { XlsxDifferentialStyle } from "../../styles/types";

/** Palette and names available when reading a worksheet's rules. */
export interface XlsxConditionalContext {
  /** Differential records that can be written back. */
  readonly styles: readonly (XlsxDifferentialStyle | undefined)[];
  /** Read-only differential records at the same source indices. */
  readonly previewStyles: readonly (Pick<WorkbookConditionalFormulaPreview, "style" | "clearBorders"> | undefined)[];
  /** Resolves a source palette color. */
  readonly color: ReturnType<typeof styleColorReader>;
  /** @param source - Formula at the first source region. @param anchor - Its source region. @returns A mapped local formula. */
  resolveNames(source: string, anchor: WorkbookRange): string | undefined;
}

/** Mutually exclusive native write support and source-only projection. */
export type XlsxConditionalRead =
  | { readonly formats: readonly WorkbookConditionalFormat[]; readonly previews?: undefined }
  | { readonly formats?: undefined; readonly previews?: readonly WorkbookConditionalPreviewRule[] };

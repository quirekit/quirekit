import type { WorkbookConditionalIconIdentity } from "@quirekit/workbook";
import type { styleColorReader } from "../../styles/color";
import type { XlsxDifferentialStyle } from "../../styles/types";

/** Ownership of the native hidden rows while a worksheet filter is active. */
export interface XlsxFilterVisibility {
  /** Hidden independently of the filter, including any overlap. */
  readonly manual: ReadonlySet<number>;
  /** Hidden by the most recent filter application. */
  readonly filtered: ReadonlySet<number>;
}
/** Source style and calendar information used by native filter criteria. */
export interface XlsxFilterReadContext {
  /** Source workbook calendar epoch. */
  readonly dateSystem: "1900" | "1904";
  /** Style records retaining native indexes. */
  readonly differentials: readonly (XlsxDifferentialStyle | undefined)[];
  /** Resolves native palette entries. */
  readonly resolveColor: ReturnType<typeof styleColorReader>;
}

/** @param row - Native data row. @param column - Criteria column. @returns Its calculated glyph, or null for no icon. */
export type XlsxFilterIconReader = (row: number, column: number) => WorkbookConditionalIconIdentity | null;

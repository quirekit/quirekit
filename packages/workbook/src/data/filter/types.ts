import type { WorkbookCellResult } from "../../model/types";
import type { WorkbookConditionalIconIdentity } from "../../presentation/conditional/types";
import type { WorkbookCellAppearance } from "../../presentation/types";
import type { WorkbookFilterColorSource } from "../types";

/** Inputs, styles and color capabilities at a single worksheet checkpoint. */
export interface WorkbookFilterReader {
  /** Calendar epoch of the workbook. */
  readonly dateSystem: "1900" | "1904";
  /** @param row - Data row. @param column - Criteria column. @returns A resolved spreadsheet value. */
  result(row: number, column: number): WorkbookCellResult;
  /** @param row - Data row. @param column - Criteria column. @returns Its effective ordinary format. */
  format(row: number, column: number): WorkbookCellAppearance;
  /** @param row - Data row. @param column - Criteria column. @param source - Cell fill or font.
   * @returns Effective color, null for no fill, or undefined for unrepresented paint. */
  paint(row: number, column: number, source: WorkbookFilterColorSource): string | null | undefined;
  /** @param row - Data row. @param column - Criteria column. @returns Its icon or null when no icon is displayed. */
  icon(row: number, column: number): WorkbookConditionalIconIdentity | null;
}

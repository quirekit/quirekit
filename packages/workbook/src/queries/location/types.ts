import type { WorkbookValidationRule } from "../../data/validation/types";
import type { WorkbookAddress, WorkbookCellRead, WorkbookRange } from "../../model/types";

/** Cell condition chosen in a worksheet's location tool. */
export type WorkbookLocationKind = "data" | "comments" | "blank" | "visible" | "last" | "region" | "row-differences" | "column-differences" | "merged" | "validation";

/** Scalar result categories used when locating stored inputs. */
export type WorkbookLocationDataType = "number" | "text" | "logical" | "error";

/** Criteria for selecting worksheet cells without changing the workbook. */
export interface WorkbookLocationQuery {
  /** One location condition. */
  readonly kind: WorkbookLocationKind;
  /** Explicit multi-cell selection, when present. */
  readonly scope?: WorkbookRange;
  /** Include authored literal inputs for the data condition. */
  readonly constants?: boolean;
  /** Include authored formulas for the data condition. */
  readonly formulas?: boolean;
  /** Scalar input and calculated result types to accept for the data condition. */
  readonly types?: readonly WorkbookLocationDataType[];
  /** Locate every validation rule, or only rules with the active cell's settings. Defaults to all. */
  readonly validation?: "all" | "same";
}

/** Bounded access to the published worksheet state for one location query. */
export interface WorkbookLocationReader {
  /** @returns Bounds of authored cells and calculated result rectangles, if any. */
  used(): WorkbookRange | null;
  /** @returns The last used cell, including explicit formatting, or A1 on an empty sheet. */
  last(): WorkbookAddress;
  /** @param address - Active cell. @returns Its connected data block. */
  region(address: WorkbookAddress): WorkbookRange;
  /** @param scope - Worksheet rectangle. @returns Authored inputs and their scalar results. */
  inputs(scope: WorkbookRange): Iterable<WorkbookCellRead>;
  /** @param address - Worksheet cell. @returns Committed input and displayed result. */
  cell(address: WorkbookAddress): WorkbookCellRead;
  /** @param scope - Worksheet rectangle. @returns All complete merged rectangles touching it. */
  merges(scope: WorkbookRange): readonly WorkbookRange[];
  /** @param scope - Worksheet rectangle. @returns All validation rules touching it, with their original origins. */
  validations(scope: WorkbookRange): readonly WorkbookValidationRule[];
  /** @param scope - Worksheet rectangle. @returns Discussion anchors whose scopes intersect it. */
  comments(scope: WorkbookRange): Iterable<WorkbookAddress>;
  /** @param row - Physical row. @returns Whether collapsed, filtered or manually hidden. */
  rowHidden(row: number): boolean;
  /** @param column - Physical column. @returns Whether collapsed or manually hidden. */
  columnHidden(column: number): boolean;
}

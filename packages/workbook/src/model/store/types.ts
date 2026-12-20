import type { NumericRow } from "./numeric";
import type { WorkbookWorksheetSorts } from "../../data/sort/types";
import type { WorkbookAutoFilter } from "../../data/types";
import type { WorkbookWorksheetDimensions } from "../../presentation/dimensions/types";
import type { WorkbookWorksheetView } from "../../presentation/view/types";
import type { WorkbookCell, WorkbookRange } from "../types";
import type { WorkbookWorksheetIdentity } from "../../structure/types";

/** Sparse worksheet storage with stable sheet identity. */
export interface StoredSheet {
  /** Stable worksheet directory record. */
  identity: WorkbookWorksheetIdentity;
  /** Nonempty rows and cells. */
  readonly rows: Map<number, Map<number, WorkbookCell> | NumericRow>;
  /** Rectangle for the last directory read of this sheet. */
  bounds: WorkbookRange | null | undefined;
  /** Active filter on the authoritative worksheet. */
  autoFilter?: WorkbookAutoFilter | undefined;
  /** Independent workbook and ordinary filter sort criteria. */
  sorts: WorkbookWorksheetSorts | null;
  /** Saved normal worksheet view at the current revision. */
  view: WorkbookWorksheetView;
  /** Current sparse dimensions on top of imported defaults. */
  dimensions: WorkbookWorksheetDimensions;
}

/** Minimal positional lookup shared by packed rows and sparse worksheet indexes. */
export interface StoredEntries<T> extends Iterable<[number, T]> {
  /** Number of occupied keys. */
  readonly size: number;
  /** @param position - Worksheet axis position. @returns Value at that index if occupied. */
  get(position: number): T | undefined;
}

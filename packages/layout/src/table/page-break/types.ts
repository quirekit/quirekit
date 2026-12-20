import type { QuireTableGeometrySnapshot } from "../types";

/** Space a page part of a table needs around a page break, in CSS pixels. */
export interface QuireTableBreakReserve {
  /** Space to reserve above the part when a page starts with it. */
  readonly lead: number;
  /** Space the part needs below it when a page ends after it. */
  readonly trailing: number;
}

/** Page-start space reserved above a continued table, carried in page continuation state. */
export interface QuireTableBreakLeadState {
  /** Table whose continuation opens the page. */
  readonly tableId: string;
  /** Space reserved above its first part, in CSS pixels. */
  readonly height: number;
}

/** Source row metadata for a repeated table header band. */
export interface QuireRepeatedTableHeaderRowState {
  /** Source row index inside the table grid. */
  readonly rowIndex: number;
  /** Stable source row id represented by the repeated header row. */
  readonly sourceRowId: string;
  /** Editable source range represented by the repeated header row. */
  readonly range: QuireTableGeometrySnapshot["rows"][number]["range"];
  /** Source row height in CSS pixels. */
  readonly height: number;
}

/** Repeated table header metadata shared by page driving and projection. */
export interface QuireRepeatedTableHeaderState {
  /** Stable table id whose header is repeated on this continuation page. */
  readonly tableId: string;
  /** Source row indexes that form the repeated header band. */
  readonly rowIndexes: readonly number[];
  /** Source rows that form the repeated header band. */
  readonly rows: readonly QuireRepeatedTableHeaderRowState[];
  /** Total repeated header band height in CSS pixels. */
  readonly height: number;
}

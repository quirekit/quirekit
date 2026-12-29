import type { Attrs, Node } from "@quirekit/pm";

/** Conversion between the editor's table nodes and the standard grid. */
export interface WordRevisionTableSocket {
  /** Node names of the table, its rows and its cells. */
  readonly nodes: { readonly table: string; readonly row: string; readonly cell: string };
  /**
   * Marks and attributes one table operation leaves. Deleting and merging count rows and cells in the table before the
   * operation, inserting and splitting in the table after it; the result is written onto that table.
   *
   * @param before - Table before the operation.
   * @param after - Table after it.
   * @param edit - What the operation did.
   * @returns What to write, or null when the standard has no place for it and the operation takes effect untracked.
   */
  readonly track: (before: Node, after: Node, edit: WordTableEdit) => WordTableChange | null;
  /** @param table - Table node. @returns Its grid now and before its revisions. */
  readonly read: (table: Node) => WordTableGrid;
  /** @param table - Table node. @param layout - Grid the standard rearranged. @returns Attributes to write back. */
  readonly write: (table: Node, layout: WordTableGrid) => WordTableChange;
}

/** One cell, by its row and its place in the row's nodes. */
export interface WordTableCellAt {
  /** Row index. */
  readonly row: number;
  /** Cell index within the row's nodes. */
  readonly cell: number;
}

/** One table operation; rows and cells are counted in the table `track` names. */
export type WordTableEdit =
  | { /** Rows inserted or deleted. */ readonly kind: "insert" | "delete"; /** Row indexes. */ readonly rows: readonly number[] }
  | { /** Cells changed. */ readonly kind: "insert" | "delete" | "merge" | "split"; /** Cells. */ readonly cells: readonly WordTableCellAt[] };

/** One table operation a command recorded in its transaction, by the steps it took. */
export interface WordTableEditSteps {
  /** First step index of the operation in the command's own transaction. */
  readonly from: number;
  /** Step index after its last step. */
  readonly to: number;
  /** What it did. */
  readonly edit: WordTableEdit;
}

/** Shape of one standard grid cell. */
export interface WordTableCellShape {
  /** Grid columns it covers. */
  readonly span: number;
  /** Width, when it has an absolute one. */
  readonly width?: number | undefined;
  /** Vertical merge. */
  readonly merge: "none" | "restart" | "continue";
}

/** One cell of a grid row; a null cell is a continuation with no node of its own in the editor. */
export interface WordTableGridCell {
  /** Cell index within the row's nodes, or null for a continuation. */
  readonly cell: number | null;
  /** Shape now. */
  readonly shape: WordTableCellShape;
  /** Shape before its revision. */
  readonly former?: WordTableCellShape | undefined;
  /** Vertical merge before its own revision (§17.13.5.3). */
  readonly formerMerge?: WordTableCellShape["merge"] | undefined;
}

/** One grid row. */
export interface WordTableGridRow {
  /** Grid columns skipped before the first cell. */
  readonly before: number;
  /** Grid columns left after the last cell. */
  readonly after: number;
  /** Skipped columns before the revision. */
  readonly former?: { readonly before: number; readonly after: number } | undefined;
  /** Cells in order. */
  readonly cells: readonly WordTableGridCell[];
}

/** A table as the standard sees it. */
export interface WordTableGrid {
  /** Column widths. */
  readonly grid: readonly number[];
  /** Column widths before the revision. */
  readonly former?: { readonly grid: readonly number[] } | undefined;
  /** Rows in order. */
  readonly rows: readonly WordTableGridRow[];
}

/**
 * Attributes a table, its rows and its cells keep their former values in, as records of the revision (§17.13.5.34, .33,
 * .37, .35, .36) and its former vertical merge (§17.13.5.3). A row has two: of its own properties, and of the table
 * properties it has other values of, which a socket names `table` on the row. `before` of such a record names only the attributes that changed.
 */
export const WORD_TABLE_FORMER_HOLDERS = {
  table: "wordTablePropertyRevision",
  grid: "wordTableGridRevision",
  row: "wordTableRowPropertyRevision",
  exceptions: "wordTableRowExceptionRevision",
  cell: "wordTableCellPropertyRevision",
  merge: "wordTableCellMergeRevision"
} as const;

/** Attributes and marks to write onto a table, its rows and its cells. */
export interface WordTableChange {
  /** Table attributes. */
  readonly table?: Attrs | undefined;
  /** The table's grid attributes before the operation, when it changed them and they keep their former value. */
  readonly formerGrid?: Attrs | undefined;
  /** Row attributes and marks. */
  readonly rows?: readonly { readonly row: number; readonly attrs?: Attrs | undefined; readonly mark?: "inserted" | "deleted" | undefined }[] | undefined;
  /** Cell attributes and marks; `added` cells are new empty ones, such as after the first of a merge goes. */
  readonly cells?: readonly (WordTableCellAt & {
    readonly attrs?: Attrs | undefined;
    readonly mark?: "inserted" | "deleted" | undefined;
    readonly added?: boolean | undefined;
    /** The cell's attributes before the operation, when it changed them and they keep their former value. */
    readonly former?: Attrs | undefined;
    /** The cell's vertical merge before a merge, which its record keeps (§17.13.5.3); `attrs` hold the new one. */
    readonly formerMerge?: WordTableCellShape["merge"] | undefined;
  })[] | undefined;
}
